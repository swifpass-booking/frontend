'use client';

/**
 * Hands-free voice conversation with the booking agent, ChatGPT-voice style:
 *   one open websocket (lib/voiceStream.ts); the mic never closes between turns, and talking
 *   over the reply cuts it off and starts a new turn.
 * The mic button lives in the search card; VoiceMode.tsx renders this state.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { getCart, getMyAlerts, heldSeats, holdInCart, request, toOffer } from '../api/rest';
import { postVoiceTurn } from '../api/voiceAgent';
import { answer, startCollect, type Collect, type Contact } from '../lib/contact-collect';
import type { Buyer } from './TripContext';
import { openVoiceStream, type VoiceStream } from '../lib/voiceStream';
import { isVenueMode } from '../lib/offers';
import { useLang } from './LangContext';
import type { AgentPlace, VoiceSearch, VoiceTurnResponse } from '../types/agent';
import type { Offer, SearchCriteria, SeatPick, TravelMode } from '../types/domain';

export type VoicePhase = 'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking';

interface LogEntry {
  role: 'user' | 'assistant';
  text: string;
  /** True for replies that arrived this page load — they get the typing animation. */
  live?: boolean;
  /** Already shown word by word while the model wrote it. */
  streamed?: boolean;
  /** Part of the contact questions: never sent to the agent. */
  private?: boolean;
  /** The search the agent ran for this reply: the chat shows its results as cards. */
  search?: SearchCriteria;
  /** The cart this reply created or changed: the planner shows its card under this message. */
  cartId?: string;
  /** Places the guide listed in this reply: shown as cards under it. */
  places?: AgentPlace[];
}

const WHERE_AM_I = /\bwhere am i\b|\b(show|find|get) (me )?my (current )?location\b|\bmy (current )?location\b|म कहाँ छु/i;

const STORE_KEY = 'swiftpass-voice-chat-v1';

function loadChat(): { log: LogEntry[]; sessionId: string | null } {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORE_KEY) || 'null');
    if (raw && Array.isArray(raw.log)) return { log: raw.log.map((e: LogEntry) => ({ ...e, live: false })), sessionId: raw.sessionId ?? null };
  } catch {
    /* storage unavailable or corrupt — start fresh */
  }
  return { log: [], sessionId: null };
}

const lastCart = (log: LogEntry[]) => [...log].reverse().find((e) => e.cartId)?.cartId ?? null;
const pastMessages = (log: LogEntry[]) => log.filter((e) => !e.private).slice(-12).map((e) => ({ role: e.role, text: e.text.slice(0, 1000) }));

const HISTORY_KEY = 'swiftpass-chat-history-v1';
const MAX_CHATS = 30;

/** A past conversation shown in the planner's sidebar. Its id is the agent session id. */
export interface SavedChat {
  id: string;
  title: string;
  updatedAt: number;
  log: LogEntry[];
}

function loadHistory(): SavedChat[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((c) => c && typeof c.id === 'string' && Array.isArray(c.log)) : [];
  } catch {
    return [];
  }
}

function saveHistory(chats: SavedChat[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(chats));
  } catch {
    /* storage full or blocked: the sidebar just won't remember */
  }
}

/** Map the agent's search onto the form. The backend matches cities case-insensitively. */
function toCriteria(s: VoiceSearch): SearchCriteria {
  const mode: TravelMode = s.mode ?? 'bus';
  const match = (v: string | null) => (v ? v.trim().replace(/\b\w/g, (c) => c.toUpperCase()) : '');
  return {
    mode,
    from: isVenueMode(mode) ? '' : match(s.from),
    to: isVenueMode(mode) ? '' : match(s.to),
    city: isVenueMode(mode) ? match(s.to || s.from) : '',
    date: s.date || new Date().toLocaleDateString('en-CA') /* local day, not UTC */,
    passengers: s.passengers || 1,
    offerIds: s.offerIds,
  };
}

interface VoiceValue {
  open: boolean;
  active: boolean;
  phase: VoicePhase;
  /** Live mic loudness 0..1, read by animations (a ref so it doesn't re-render per frame). */
  levelRef: MutableRefObject<number>;
  log: LogEntry[];
  cartId: string | null;
  trackId: string | null;
  closeTrack: () => void;
  /** The traveller's own position map ("where am I"). */
  showMe: boolean;
  closeMe: () => void;
  error: string | null;
  supported: boolean;
  start: () => void;
  stop: () => void;
  close: () => void;
  /** The reply the model is writing right now, or ''. */
  partial: string;
  send: (text: string) => void;
  /** Anonymous owner of this chat's holds and carts (its session id). No account needed until payment. */
  guestKey: () => string;
  /** Hold the picked seats from a result card and show the cart in the chat. */
  holdOffer: (offer: Offer, qty: number, seats: SeatPick[]) => Promise<void>;
  reviewInCheckout: (leg?: number) => void;
  dismissCart: () => void;
  startOver: () => void;
  /** Past conversations, newest first, and the id of the one on screen. */
  chats: SavedChat[];
  activeChatId: string | null;
  openChat: (id: string) => void;
  deleteChat: (id: string) => void;
}

const VoiceContext = createContext<VoiceValue | null>(null);

const REVIEW_WORDS = /\b(confirm|yes|go ahead|checkout|check out|review|pay|payment|continue|proceed|book it)\b/i;
const DISMISS_WORDS = /\b(cancel|no thanks|never mind|not now)\b/i;

let speakToken = 0; // bumped whenever browser speech is stopped or restarted

let speakingAudio: HTMLAudioElement | null = null;

function stopSpeaking() {
  speakToken++;
  speakingAudio?.pause();
  speakingAudio = null;
}

/** One sentence in the server's Kokoro voice, as an object URL. No browser-voice fallback: if the server is down the reply stays text-only. */
async function fetchSpeech(text: string, lang: string): Promise<string | null> {
  try {
    const res = await fetch('/agent/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang }) });
    return res.ok ? URL.createObjectURL(await res.blob()) : null;
  } catch {
    return null; // silent on purpose
  }
}

async function play(url: string | null, token: number) {
  if (!url) return;
  if (token === speakToken) {
    // else the user talked over it while it rendered
    const audio = new Audio(url);
    speakingAudio = audio;
    await new Promise<void>((resolve) => {
      audio.onended = () => resolve();
      audio.onerror = () => resolve();
      audio.onpause = () => resolve();
      void audio.play().catch(() => resolve());
    });
  }
  URL.revokeObjectURL(url);
}

const splitSentences = (text: string) => text.split(/(?<=[.!?।])\s+/).map((s) => s.trim()).filter(Boolean); // same rule as the agent's

interface ProviderProps {
  token: string | null;
  onReviewOffer: (offer: Offer, passengers: number, seats?: SeatPick[], zoneId?: string, buyer?: Buyer) => void;
  children: ReactNode;
}

export function VoiceProvider({ token, onReviewOffer, children }: ProviderProps) {
  const { lang } = useLang();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(false);
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [log, setLog] = useState<LogEntry[]>(() => loadChat().log);
  // The reply being written right now. Kept out of the log so storage is not rewritten on every word.
  const [partial, setPartial] = useState('');
  const streamedRef = useRef(false); // the reply on its way was shown as it came, so it is not typed out again
  const turnRef = useRef(0);
  const [chats, setChats] = useState<SavedChat[]>(() => (token ? loadHistory() : [])); // a guest's chats live only in memory
  const [cartId, setCartId] = useState<string | null>(() => lastCart(loadChat().log)); // survives a reload, so "confirm" still works
  const collectRef = useRef<Collect | null>(null); // the contact questions, while a guest is answering them
  const langRef = useRef(lang);
  langRef.current = lang;
  const [trackId, setTrackId] = useState<string | null>(null);
  const [showMe, setShowMe] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const levelRef = useRef(0);
  const streamRef = useRef<VoiceStream | null>(null);
  const sessionRef = useRef<string | null>(loadChat().sessionId);
  const activeRef = useRef(false);
  const cartRef = useRef<string | null>(null);
  const lastReplyRef = useRef('');
  const reviewRef = useRef(onReviewOffer);
  reviewRef.current = onReviewOffer;
  const logRef = useRef(log);
  logRef.current = log;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const tokenRef = useRef(token);
  tokenRef.current = token;
  // The agent service calls the API for the traveller, so it gets a 10-minute bearer token. The long-lived
  // session is an httpOnly cookie that scripts (and so an XSS) cannot read.
  const agentTokenRef = useRef<string | null>(null);
  const refreshAgentToken = useCallback(async () => {
    if (!tokenRef.current) return (agentTokenRef.current = null);
    try {
      agentTokenRef.current = (await request<{ token: string }>('/auth/agent-token', { method: 'POST' })).token;
    } catch {
      agentTokenRef.current = null;
    }
    return agentTokenRef.current;
  }, []);
  useEffect(() => {
    if (!token) {
      agentTokenRef.current = null;
      return;
    }
    void refreshAgentToken();
    const id = setInterval(() => void refreshAgentToken(), 8 * 60 * 1000);
    return () => clearInterval(id);
  }, [token, refreshAgentToken]);
  cartRef.current = cartId;

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify({ log: log.slice(-60), sessionId: sessionRef.current }));
    } catch {
      /* ignore */
    }
  }, [log]);

  // Every change to the conversation updates its entry in the history (keyed by the agent session id).
  useEffect(() => {
    const id = sessionRef.current;
    const firstUser = log.find((e) => e.role === 'user');
    if (!id || !firstUser) return;
    setChats((all) => {
      const entry: SavedChat = {
        id,
        title: firstUser.text.trim().slice(0, 48) || 'New chat',
        updatedAt: Date.now(),
        log: log.slice(-60).map((e) => ({ ...e, live: false })),
      };
      // A known chat keeps its place, so opening it does not reshuffle the list; a new one goes on top.
      const next = all.some((c) => c.id === id) ? all.map((c) => (c.id === id ? entry : c)) : [entry, ...all].slice(0, MAX_CHATS);
      if (tokenRef.current) saveHistory(next);
      return next;
    });
  }, [log]);

  const supported =
    typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof AudioWorkletNode !== 'undefined' && typeof WebSocket !== 'undefined';

  const halt = useCallback(() => {
    activeRef.current = false;
    streamRef.current?.close();
    streamRef.current = null;
    stopSpeaking();
    levelRef.current = 0;
    setPartial('');
    setActive(false);
    setPhase('idle');
  }, []);

  useEffect(() => halt, [halt]);
  // The speech language is fixed per socket: switching language closes the mic, tap it again to listen in the new one.
  useEffect(() => halt, [lang, halt]);

  // Signing out, or another traveller signing in: the chat and the agent session belong to the previous one.
  const prevToken = useRef(token);
  useEffect(() => {
    const was = prevToken.current;
    prevToken.current = token;
    if (!was && token) {
      // Signing in keeps what was just said as a guest, on top of the saved history.
      setChats((guest) => {
        const next = [...guest, ...loadHistory().filter((c) => !guest.some((g) => g.id === c.id))].slice(0, MAX_CHATS);
        saveHistory(next);
        return next;
      });
    }
    if (!was || was === token) return;
    halt();
    collectRef.current = null;
    sessionRef.current = null;
    setCartId(null);
    setTrackId(null);
    setLog([]);
    setChats([]); // another traveller must not see this one's past chats
    saveHistory([]);
    try {
      sessionStorage.removeItem(STORE_KEY);
    } catch {
      /* ignore */
    }
  }, [token, halt]);

  // Proactive warnings: while signed in, check the traveller's coming trips and tell them about a new delay or weather risk
  // without being asked. Each alert is announced once per trip (and again if it gets worse); it is only spoken when the agent is idle.
  const announced = useRef(new Set<string>());
  useEffect(() => {
    if (!token) {
      announced.current.clear();
      return;
    }
    let cancelled = false;
    const check = () =>
      getMyAlerts(token)
        .then(({ alerts }) => {
          if (cancelled) return;
          const fresh = alerts.flatMap((t) => t.alerts.map((a) => ({ t, a, key: `${t.bookingId}:${a.type}:${a.severity}` }))).filter((x) => !announced.current.has(x.key));
          if (!fresh.length) return;
          fresh.forEach((x) => announced.current.add(x.key));
          // Answer in the language the traveller last used: Devanagari in their latest message means Nepali.
          const ne = /[\u0900-\u097F]/.test([...logRef.current].reverse().find((e) => e.role === 'user')?.text ?? '');
          const text = fresh.map((x) => (ne ? `ध्यान दिनुहोस्: तपाईंको ${x.t.title} यात्रा। ${x.a.messageNe}` : `Heads up: your ${x.t.title} trip. ${x.a.message}`)).join(' ');
          setLog((l) => [...l, { role: 'assistant', text, live: true }]);
          setTrackId(fresh[0].t.occurrenceId); // show the live map beside the warning
          setOpen(true);
          if (phaseRef.current === 'idle' || phaseRef.current === 'listening') sayLocally(text, ne ? 'ne' : 'en');
        })
        .catch(() => undefined); // an unreachable feed must never interrupt the traveller
    check();
    const id = window.setInterval(check, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  /** Speak sentences in order as they are handed in, then return to listening, unless the user talks over it.
   *  Each one is fetched at once, so the next is ready when the last one ends. */
  function speaker(lang: string) {
    stopSpeaking();
    const token = speakToken;
    const spoken: string[] = [];
    let queue = Promise.resolve();
    let fetched: Promise<unknown> = Promise.resolve(); // one synthesis at a time, or the first sentence waits behind the rest
    const add = (sentence: string) => {
      if (token !== speakToken) return;
      spoken.push(sentence);
      setPhase('speaking');
      const audio = fetched.then(() => (token === speakToken ? fetchSpeech(sentence, lang) : null));
      fetched = audio;
      queue = queue.then(async () => play(await audio, token));
    };
    return {
      // By text, not position: the model may start a second message, which counts from zero again.
      partial: (sentences: string[]) => sentences.filter((s) => !spoken.includes(s)).forEach(add),
      finish: (text: string) => {
        splitSentences(text).filter((s) => !spoken.includes(s)).forEach(add);
        void queue.then(() => {
          if (token === speakToken) setPhase(activeRef.current ? 'listening' : 'idle');
        });
      },
    };
  }

  const sayLocally = (text: string, lang = 'en') => speaker(lang).finish(text);

  /** A guest is asked who they are before being taken to checkout. */
  function askContact(leg: number) {
    const { next, say } = startCollect(leg, langRef.current);
    collectRef.current = next;
    setLog((l) => [...l, { role: 'assistant', text: say, live: true, private: true }]);
    sayLocally(say, langRef.current);
  }

  /** Shared by spoken and typed input. Returns true if the utterance was handled locally. */
  function handleLocally(text: string): boolean {
    // First, so that an answer is never mistaken for a command.
    if (collectRef.current && !tokenRef.current) {
      streamRef.current?.cancel();
      const { next, say, done } = answer(collectRef.current, text, langRef.current);
      const { leg } = collectRef.current;
      collectRef.current = next;
      setLog((l) => [...l, { role: 'assistant', text: say, live: true, private: true }]);
      sayLocally(say, langRef.current);
      if (done) void reviewInCheckout(leg, done);
      return true;
    }
    if (WHERE_AM_I.test(text)) {
      streamRef.current?.cancel();
      setShowMe(true);
      const reply = "Here's where you are. Allow location in your browser if it asks.";
      setLog((l) => [...l, { role: 'assistant', text: reply, live: true }]);
      sayLocally(reply);
      return true;
    }
    if (cartRef.current && DISMISS_WORDS.test(text)) {
      streamRef.current?.cancel();
      setCartId(null);
      const reply = "Okay, I've put that aside. What would you like to do instead?";
      setLog((l) => [...l, { role: 'assistant', text: reply, live: true }]);
      sayLocally(reply);
      return true;
    }
    if (cartRef.current && REVIEW_WORDS.test(text)) {
      streamRef.current?.cancel();
      if (tokenRef.current) void reviewInCheckout();
      else askContact(0);
      return true;
    }
    return false;
  }

  /** Remember what a finished agent turn produced (session, cart, tracked vehicle) and return its chat entry: voice and typed turns share this. */
  const recordTurn = useCallback((r: VoiceTurnResponse, streamed: boolean): LogEntry => {
    sessionRef.current = r.sessionId;
    if (r.cartId) setCartId(r.cartId);
    if (r.trackOccurrenceId) setTrackId(r.trackOccurrenceId);
    return { role: 'assistant', text: r.reply, streamed, live: true, search: r.search ? toCriteria(r.search) : undefined, cartId: r.cartId ?? undefined, places: r.places ?? undefined };
  }, []);

  const connect = useCallback(async () => {
    setError(null);
    try {
      if (!agentTokenRef.current) await refreshAgentToken();
      const stream = await openVoiceStream(
        { sessionId: sessionRef.current, getToken: () => agentTokenRef.current, lang, history: pastMessages(logRef.current) },
        {
          onLevel: (l) => (levelRef.current = l),
          onSpeechStart: () => {
            stopSpeaking();
            setPartial('');
            setPhase('listening');
          },
          onSpeechEnd: (dropped) => setPhase(dropped ? 'listening' : 'transcribing'),
          onTranscript: (text) => {
            setLog((l) => [...l, { role: 'user', text, private: !!collectRef.current }]);
            if (!handleLocally(text)) setPhase('thinking');
          },
          onEmpty: () => setPhase('listening'),
          onPartial: (p) => {
            streamedRef.current = true;
            setPartial(p.text);
          },
          onReply: (r) => {
            lastReplyRef.current = r.speech ?? r.reply;
            const entry = recordTurn(r, streamedRef.current);
            streamedRef.current = false;
            setPartial('');
            setLog((l) => [...l, entry]);
          },
          onPlaybackStart: () => setPhase('speaking'),
          onPlaybackEnd: () => setPhase('listening'),
          onAudioUnavailable: () => sayLocally(lastReplyRef.current),
          onError: (detail) => {
            setPartial('');
            setError(detail);
            setPhase('listening');
          },
          onClose: () => {
            if (!activeRef.current) return;
            setError('Voice connection lost.');
            halt();
          },
        },
      );
      if (!activeRef.current) return stream.close();
      streamRef.current = stream;
      setPhase('listening');
    } catch (err) {
      setError(
        (err as Error).message === 'busy'
          ? 'Voice is busy right now — try again in a moment, or type instead.'
          : 'Could not start voice — allow the microphone in the browser, or type instead.',
      );
      halt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [halt]);

  async function sendTyped(raw: string) {
    const text = raw.trim();
    if (!text) return;
    const history = pastMessages(logRef.current);
    setLog((l) => [...l, { role: 'user', text, private: !!collectRef.current }]);
    if (handleLocally(text)) return;
    setPhase('thinking');
    const stream = streamRef.current;
    if (stream) return stream.sendText(text);
    // Mic muted: no socket, so use the plain HTTP turn and the browser voice.
    let entry: LogEntry;
    let speech: string | undefined;
    const turn = ++turnRef.current;
    const voice = speaker(lang);
    let streamed = false;
    setPartial('');
    try {
      const r = await postVoiceTurn({ sessionId: sessionRef.current, message: text, lang, history, token: agentTokenRef.current ?? (await refreshAgentToken()) }, (p) => {
        if (turn !== turnRef.current) return; // a newer message is being answered
        streamed = true;
        setPartial(p.text);
        voice.partial(p.sentences);
      });
      speech = r.speech ?? undefined;
      entry = recordTurn(r, streamed);
    } catch (err) {
      const message = (err as Error).message || 'Something went wrong talking to the assistant.';
      setError(message);
      entry = { role: 'assistant', text: message, streamed, live: true };
    }
    if (turn === turnRef.current) setPartial('');
    setLog((l) => [...l, entry]);
    voice.finish(speech ?? entry.text);
  }

  function guestKey(): string {
    const id = sessionRef.current ?? crypto.randomUUID().replace(/-/g, ''); // the agent reuses this id as its session
    sessionRef.current = id;
    return id;
  }

  async function reviewInCheckout(leg = 0, contact?: Contact) {
    const id = cartRef.current;
    if (!id) return;
    halt();
    try {
      const cart = await getCart(id, tokenRef.current, sessionRef.current);
      const first = cart.items[leg] ?? cart.items[0];
      if (!first) {
        setError("That trip isn't held anymore — ask me to search again.");
        return;
      }
      // Hand over exactly what was held and quoted: the seats, or the count-based zone.
      const seats = await heldSeats(first);
      reviewRef.current(toOffer(first.offer), first.qty, seats, seats ? undefined : first.zoneId, { guestKey: sessionRef.current ?? undefined, contact });
      setOpen(false);
    } catch (err) {
      setError((err as Error).message || 'Could not load that trip.');
    }
  }

  const value = useMemo<VoiceValue>(
    () => ({
      open,
      active,
      phase,
      levelRef,
      log,
      partial,
      cartId,
      trackId,
      closeTrack: () => setTrackId(null),
      showMe,
      closeMe: () => setShowMe(false),
      error,
      supported,
      start: () => {
        if (!supported) return;
        activeRef.current = true;
        setActive(true);
        stopSpeaking();
        void connect();
      },
      stop: halt,
      close: () => {
        halt();
        setOpen(false);
      },
      send: (text) => {
        stopSpeaking();
        void sendTyped(text);
      },
      guestKey,
      holdOffer: async (offer, qty, seats) => {
        setCartId(await holdInCart(offer, qty, seats, tokenRef.current, guestKey()));
      },
      reviewInCheckout: (leg?: number) => void reviewInCheckout(leg),
      dismissCart: () => {
        collectRef.current = null;
        setCartId(null);
      },
      chats,
      activeChatId: sessionRef.current,
      openChat: (id) => {
        const c = chats.find((x) => x.id === id);
        if (!c) return;
        halt();
        sessionRef.current = c.id;
        setLog(c.log.map((e) => ({ ...e, live: false })));
        collectRef.current = null;
        setCartId(lastCart(c.log));
        setTrackId(null);
        setError(null);
      },
      deleteChat: (id) => {
        setChats((all) => {
          const next = all.filter((c) => c.id !== id);
          if (tokenRef.current) saveHistory(next);
          return next;
        });
        if (sessionRef.current === id) {
          halt();
          sessionRef.current = null;
          collectRef.current = null;
          setLog([]);
          setCartId(null);
          setTrackId(null);
        }
      },
      startOver: () => {
        halt();
        sessionRef.current = null;
        collectRef.current = null;
        setLog([]);
        try {
          sessionStorage.removeItem(STORE_KEY);
        } catch {
          /* ignore */
        }
        setCartId(null);
        setTrackId(null);
        setError(null);
      },
    }),
    // handlers close over refs/stable setters only
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, active, phase, log, partial, cartId, trackId, showMe, error, supported, halt, connect, chats],
  );

  return <VoiceContext.Provider value={value}>{children}</VoiceContext.Provider>;
}

export function useVoice(): VoiceValue {
  const v = useContext(VoiceContext);
  if (!v) throw new Error('useVoice must be used inside <VoiceProvider>');
  return v;
}

'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { FormField } from '@/components/shared/FormField';
import { InlineMessage } from '@/components/shared/InlineMessage';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import jsQR from 'jsqr';
import { scanHistory, scanOccurrences, scanStats } from '@/api/rest';
import { useOfflineGate } from '@/hooks/useOfflineGate';
import { isOffline, loadOffline, saveOffline } from '@/lib/offline';
import { ArrowLeftIcon, CheckIcon, CloseIcon, ModeIcon } from '@/components/icons';
import type { AuthUser } from '@/types/auth';
import type { AdminOccurrenceRow } from '@/types/admin';
import { cn } from '@/lib/utils';
import type { RejectReason, ScanCounts, ScanEvent, ScanVerdict } from '@/types/gate';

/**
 * Swiftpass — Gate Board (operator console)
 *
 * Real online scanning: the camera decodes a QR into a ticket code, the code
 * is sent to POST /v1/scan/redeem, and the server is the single source of
 * truth for whether it's a first admission, a duplicate, or the wrong event.
 *
 * This is the online-only version. The Flutter app's GateValidator already
 * implements the offline, device-bound, signature-verified version of this
 * pipeline for when a venue has no connectivity — that gets wired to a real
 * signed manifest in a later pass.
 */

const CARD = 'rounded-2xl border border-slate-200 bg-white shadow-card';

const REJECT_COPY: Record<RejectReason, string> = {
  unknown_code: 'This code was not issued by Swiftpass.',
  wrong_occurrence: 'This ticket belongs to a different event.',
  revoked: 'This ticket was cancelled or refunded.',
  already_redeemed: 'Already used.',
};

function clockOf(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(
    d.getSeconds()
  ).padStart(2, '0')}`;
}

function Stat({ label, value, tone = 'text-navy-950' }: { label: string; value: number; tone?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</span>
      <span className={cn('text-3xl font-extrabold tabular-nums', tone)}>{value}</span>
    </div>
  );
}

function ScanRow({ e }: { e: ScanEvent }) {
  return (
    <div className="grid grid-cols-[16px_1fr_auto] items-center gap-3 border-b border-slate-100 px-4 py-2 last:border-b-0">
      {e.accepted ? <CheckIcon className="size-4 text-emerald-600" /> : <CloseIcon className="size-4 text-red-600" />}
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-navy-950">{e.passengerName || 'Unknown ticket'}</div>
        <div className="truncate text-xs text-slate-400">
          {e.accepted ? e.tripTitle : e.message}
          {e.zoneLabel ? ` · ${e.zoneLabel}` : ''}
          {e.scannedBy ? ` · ${e.scannedBy}` : ''}
        </div>
      </div>
      <div className="text-right">
        <div className="text-xs font-semibold tabular-nums text-navy-950">{clockOf(e.decidedAt)}</div>
        <div className="text-[10px] uppercase tracking-wide text-slate-400">{e.gate}</div>
      </div>
    </div>
  );
}

interface GateBoardProps {
  user: AuthUser | null;
  token: string | null;
  onBack: () => void;
  onSignIn: () => void;
  backLabel?: string;
  /** Rendered inside the admin panel, which already has its own header and back link. */
  embedded?: boolean;
}

export default function GateBoard({ user, token, onBack, onSignIn, backLabel = 'Back to booking site', embedded = false }: GateBoardProps) {
  const isStaff = user?.role === 'admin' || user?.role === 'operator_staff' || user?.role === 'gate_agent';

  const [occurrences, setOccurrences] = useState<AdminOccurrenceRow[]>([]);
  const [occurrenceId, setOccurrenceId] = useState('');
  const [gate, setGate] = useState('Gate A');
  const [counts, setCounts] = useState<ScanCounts>({ issued: 0, redeemed: 0, void: 0 });
  const [feed, setFeed] = useState<ScanEvent[]>([]);
  const [verdict, setVerdict] = useState<ScanVerdict | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [error, setError] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const lastCodeRef = useRef('');
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!isStaff) return;
    scanOccurrences(token)
      .then((res) => {
        setOccurrences(res.occurrences);
        saveOffline('events', res.occurrences);
      })
      .catch((err) => (isOffline(err) ? setOccurrences(loadOffline<AdminOccurrenceRow[]>('events') ?? []) : setError((err as Error).message)));
  }, [isStaff, token]);

  const refreshStats = useCallback(
    (occId: string) => {
      scanStats(occId, token)
        .then(setCounts)
        .catch((err) => !isOffline(err) && setError((err as Error).message));
    },
    [token]
  );

  const refreshFeed = useCallback(
    (occId: string) => {
      scanHistory(occId, token)
        .then((res) => setFeed(res.scans))
        .catch((err) => !isOffline(err) && setError((err as Error).message));
    },
    [token]
  );

  // Scan history and counts are stored server-side (not just in this tab's
  // memory), so every admin — on this laptop, another laptop, or a phone at
  // a different gate — sees the same feed. Poll so it stays live across
  // devices without needing websockets.
  useEffect(() => {
    refreshStats(occurrenceId);
    refreshFeed(occurrenceId);
    const id = setInterval(() => {
      refreshStats(occurrenceId);
      refreshFeed(occurrenceId);
    }, 4000);
    return () => clearInterval(id);
  }, [occurrenceId, refreshStats, refreshFeed]);

  const offline = useOfflineGate(occurrenceId, token);

  const handleCode = useCallback(
    async (code: string) => {
      if (busyRef.current || !code) return;
      busyRef.current = true;
      try {
        const result = await offline.redeem(code, gate);
        setError('');
        setVerdict(result);
        refreshStats(occurrenceId);
        refreshFeed(occurrenceId);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        clearTimeout(clearTimerRef.current);
        clearTimerRef.current = setTimeout(() => {
          setVerdict(null);
          busyRef.current = false;
          lastCodeRef.current = '';
        }, 1800);
      }
    },
    [occurrenceId, gate, token, offline.redeem, refreshStats, refreshFeed]
  );

  // The camera loop keeps calling the `tick` it started with, so it must reach the latest handler (current event and gate) through a ref.
  const handleRef = useRef(handleCode);
  handleRef.current = handleCode;

  const tick = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const found = jsQR(frame.data, frame.width, frame.height);
      if (found && found.data && found.data !== lastCodeRef.current && !busyRef.current) {
        lastCodeRef.current = found.data;
        handleRef.current(found.data);
      }
    }
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  // Bumped by every start and stop, so a permission answer that arrives after the page was left releases the camera.
  const runRef = useRef(0);

  function stopCamera() {
    runRef.current += 1;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }

  async function startCamera() {
    stopCamera();
    const run = runRef.current;
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (run !== runRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      if (run !== runRef.current) return;
      setCameraOn(true);
      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      if (run === runRef.current) setCameraError((err as Error).message || 'Could not access the camera.');
    }
  }

  // Opening the scanner asks for the camera straight away; leaving it releases the camera.
  useEffect(() => {
    if (isStaff) startCamera();
    return stopCamera;
  }, [isStaff]);

  function submitManual(e: FormEvent) {
    e.preventDefault();
    if (manualCode.trim()) {
      handleCode(manualCode.trim());
      setManualCode('');
    }
  }

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="text-lg font-extrabold text-navy-950">Staff access required</p>
        <p className="mt-2 text-sm text-slate-500">
          {user ? "Your account can't scan tickets." : 'Sign in with an operator or admin account to scan tickets.'}
        </p>
        <Button
          onClick={user ? onBack : onSignIn}
          className="mt-5"
        >
          {user ? backLabel : 'Sign in'}
        </Button>
      </div>
    );
  }

  const selected = occurrences.find((o) => o.id === occurrenceId);

  return (
    <div>
      {!embedded && (
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6">
          <Button variant="link" onClick={onBack}>
            <ArrowLeftIcon /> {backLabel}
          </Button>
          <span className="text-xs font-semibold text-slate-400">{user?.fullName} · Operator console</span>
        </div>
      )}

      <div className={cn(!embedded && 'mx-auto max-w-6xl px-4 py-8 sm:px-6')}>
        <div className="mb-6 flex flex-wrap items-end gap-4">
          <FormField label="Occurrence" className="w-full sm:w-80">
            <NativeSelect value={occurrenceId} onChange={(e) => setOccurrenceId(e.target.value)}>
              <option value="">All events (accept any valid ticket)</option>
              {occurrences.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title} · {new Date(o.departsAt).toLocaleString()}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Gate label" className="w-32">
            <Input value={gate} onChange={(e) => setGate(e.target.value)} />
          </FormField>
          {selected && (
            <div className="flex h-10 items-center gap-2 text-sm text-slate-500">
              <ModeIcon mode={selected.mode} className="h-4 w-4" width={16} height={16} />
              {selected.providerName}
            </div>
          )}
        </div>

        <div className="-mt-3 mb-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>
            {!occurrenceId
              ? 'To scan without a connection, choose one event: its ticket list is then saved on this device.'
              : offline.saved
                ? `${offline.saved.count} tickets saved for offline scanning, as of ${clockOf(offline.saved.at)}. Later sales and refunds are not in it.`
                : 'Ticket list not saved yet: this event needs a connection.'}
          </span>
          {occurrenceId && (
            <Button variant="link" size="sm" className="h-auto" onClick={() => offline.sync()}>
              Sync now
            </Button>
          )}
        </div>
        {offline.waiting > 0 && <InlineMessage tone="warning" className="mb-4">{offline.waiting} offline scans waiting to upload. They are sent when the connection is back.</InlineMessage>}

        {error && <p className="mb-4 text-sm font-semibold text-red-600">{error}</p>}

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div>
            <div className={cn(CARD, 'relative aspect-[4/3] overflow-hidden')}>
              <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
              <canvas ref={canvasRef} className="hidden" />

              {!cameraOn && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <Button onClick={startCamera}>Start camera</Button>
                  {cameraError && <p className="max-w-xs text-center text-xs text-red-600">{cameraError}</p>}
                </div>
              )}

              {cameraOn && (
                <>
                  <div className="pointer-events-none absolute inset-0 grid place-items-center">
                    <div className="h-56 w-56 rounded-2xl border-2 border-white/60" />
                  </div>
                  <Button variant="outline" size="sm" onClick={stopCamera} className="absolute right-3 top-3">
                    Stop
                  </Button>
                </>
              )}

              {verdict && (
                <div className={cn('absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center', verdict.accepted ? 'bg-emerald-600/95' : 'bg-red-600/95')}>
                  {verdict.accepted ? <CheckIcon className="size-12 text-white" /> : <CloseIcon className="size-12 text-white" />}
                  <p className="text-xl font-bold text-white">{verdict.accepted ? 'ADMITTED' : 'REJECTED'}</p>
                  <p className="text-sm text-white/90">
                    {verdict.passengerName || (verdict.reason && REJECT_COPY[verdict.reason]) || verdict.message}
                  </p>
                  {verdict.zoneLabel && <p className="text-sm font-bold text-white">{verdict.zoneLabel}</p>}
                  {!verdict.accepted && <p className="text-xs text-white/75">{verdict.message}</p>}
                </div>
              )}
            </div>

            <form onSubmit={submitManual} className="mt-4 flex gap-2">
              <Input
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Enter code manually (e.g. SWP1.xxxx) — camera fallback"
                aria-label="Ticket code"
                className="flex-1"
              />
              <Button type="submit" variant="outline">
                Redeem
              </Button>
            </form>
          </div>

          <div className="flex flex-col gap-6">
            <section className={cn(CARD, 'p-5')}>
              <h2 className="mb-4 text-lg font-medium tracking-tight text-navy-950">
                {occurrenceId ? 'Totals for this event' : 'Totals across all events'}
              </h2>
              <div className="flex justify-between">
                <Stat label="Issued" value={counts.issued} />
                <Stat label="Admitted" value={counts.redeemed} tone="text-emerald-600" />
                <Stat label="Remaining" value={counts.issued - counts.redeemed - counts.void} tone="text-amber-600" />
              </div>
            </section>

            <section className={cn(CARD, 'overflow-hidden')}>
              <h2 className="border-b border-slate-200 px-5 py-4 text-lg font-medium tracking-tight text-navy-950">Scan history · all gates</h2>
              <div className="max-h-96 overflow-y-auto">
                {feed.length === 0 ? (
                  <p className="px-5 py-4 text-sm text-slate-400">No scans yet — start the camera or enter a code.</p>
                ) : (
                  feed.map((e, i) => <ScanRow key={i} e={e} />)
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

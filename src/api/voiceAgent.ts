/**
 * Client for the voice concierge bridge in models/agent-project/server.py
 * (FastAPI in front of the LangGraph team in agents.py). This is a
 * different service from the Django backend — see vite.config.ts, which
 * proxies /agent to it separately from /v1.
 */
import type { VoiceTurnRequest, VoiceTurnResponse, VoicePartial } from '../types/agent';

/** POST to the agent service; throws the server's `detail` (or `fallback`) on a non-2xx reply. */
async function agentPost(path: string, contentType: string, body: BodyInit, fallback: string): Promise<Response> {
  const res = await fetch(`/agent${path}`, { method: 'POST', headers: { 'Content-Type': contentType }, body });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json?.detail || fallback);
  }
  return res;
}

export async function postVoiceTurn(payload: VoiceTurnRequest, onPartial: (p: VoicePartial) => void): Promise<VoiceTurnResponse> {
  const res = await agentPost('/turns/stream', 'application/json', JSON.stringify(payload), 'Could not reach the voice concierge.');
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) throw new Error('The connection to the assistant was lost.');
    const lines = (buffer + value).split('\n');
    buffer = lines.pop()!; // the last piece has no newline yet
    for (const line of lines) {
      const event = JSON.parse(line);
      if (event.type === 'partial') onPartial(event);
      else if (event.type === 'error') throw new Error(event.detail);
      else return event as VoiceTurnResponse;
    }
  }
}

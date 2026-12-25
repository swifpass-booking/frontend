/** Scans admitted with no signal, waiting to be sent. Kept on the device so closing the page loses nothing. */
import { toast } from 'sonner';
import { scanRedeem } from '@/api/rest';
import { isOffline, loadOffline, saveOffline } from '@/lib/offline';

interface Waiting {
  code: string;
  occurrenceId: string;
  gate: string;
}

export const queuedScans = () => loadOffline<Waiting[]>('queue') ?? [];
export const queueScan = (scan: Waiting) => saveOffline('queue', [...queuedScans(), scan]);

const refused = (why: string) => toast.error('Admitted offline, but the server refused it', { description: why, duration: Infinity });

let running: Promise<void> | null = null;

/** Sends the queue, oldest first. Safe to call often: one upload runs at a time. */
export function uploadScans(token: string | null): Promise<void> {
  running ??= (async () => {
    try {
      for (let next = queuedScans()[0]; next; next = queuedScans()[0]) {
        try {
          const result = await scanRedeem(next.code, next.occurrenceId, next.gate, token);
          if (!result.accepted) refused(`${result.passengerName ?? 'Unknown ticket'}: ${result.message}`);
        } catch (e) {
          // Keep it for a later try, unless the server answered with a refusal that a retry cannot change.
          if (isOffline(e) || (e as { status?: number }).status === 401) throw e;
          refused((e as Error).message);
        }
        saveOffline('queue', queuedScans().slice(1));
      }
    } catch {
      // Still no connection, or signed out: the scans stay queued.
    } finally {
      running = null;
    }
  })();
  return running;
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import { scanManifest, scanRedeem, type ManifestTicket } from '@/api/rest';
import { isOffline, loadOffline, saveOffline, sha256 } from '@/lib/offline';
import { queuedScans, queueScan, uploadScans } from '@/lib/scanQueue';
import type { ScanVerdict } from '@/types/gate';

interface SavedList {
  at: string;
  tickets: ManifestTicket[];
}

const savedList = (occurrenceId: string) => loadOffline<SavedList>(`manifest.${occurrenceId}`);

/** Lets a gate admit with no signal from the saved ticket list. Uploading those scans is lib/scanQueue.ts.
 *  shortcut: two gates offline at once can both admit one ticket; the upload reports it. Needs a shared local network to prevent. */
export function useOfflineGate(occurrenceId: string, token: string | null) {
  const [saved, setSaved] = useState<{ count: number; at: string } | null>(null);
  const [waiting, setWaiting] = useState(0);

  const show = useCallback(() => {
    const list = occurrenceId ? savedList(occurrenceId) : null;
    setSaved(list && { count: list.tickets.length, at: list.at });
    setWaiting(queuedScans().length);
  }, [occurrenceId]);

  const download = useCallback(async () => {
    await uploadScans(token); // first, or the fresh list would not know about our own offline admissions
    if (occurrenceId && !queuedScans().length) {
      try {
        const { tickets } = await scanManifest(occurrenceId, token);
        saveOffline(`manifest.${occurrenceId}`, { at: new Date().toISOString(), tickets });
      } catch {
        // No connection: keep the list we have.
      }
    }
    show();
  }, [occurrenceId, token, show]);

  useEffect(() => {
    download();
    const id = setInterval(download, 30_000); // picks up tickets sold since, and retries the queue
    window.addEventListener('online', download);
    return () => {
      clearInterval(id);
      window.removeEventListener('online', download);
    };
  }, [download]);

  /** The verdict from the saved list; throws when this event has none saved. */
  async function redeemOffline(code: string, gate: string): Promise<ScanVerdict> {
    const list = occurrenceId ? savedList(occurrenceId) : null;
    const tickets = list?.tickets;
    if (!list || !tickets) throw new Error('No connection. Choose an event whose ticket list was saved on this device.');
    const hash = await sha256(code);
    const ticket = tickets.find((t) => t.hash === hash);
    const verdict = (reason: ScanVerdict['reason'], message: string): ScanVerdict => ({
      accepted: !reason,
      reason,
      message,
      passengerName: ticket?.passengerName ?? null,
      zoneLabel: ticket?.zoneLabel,
    });
    if (!ticket) return verdict('unknown_code', 'Not on the saved list for this event.');
    if (ticket.status === 'void') return verdict('revoked', 'This ticket was cancelled or refunded.');
    if (ticket.status !== 'issued') return verdict('already_redeemed', 'Already used.');
    ticket.status = 'redeemed';
    saveOffline(`manifest.${occurrenceId}`, list);
    queueScan({ code, occurrenceId, gate });
    setWaiting(queuedScans().length);
    return verdict(null, 'Admitted offline.');
  }

  /** Server first; the saved list only when the server cannot be reached. */
  async function redeem(code: string, gate: string): Promise<ScanVerdict> {
    try {
      return await scanRedeem(code, occurrenceId, gate, token);
    } catch (e) {
      if (!isOffline(e)) throw e;
      return redeemOffline(code, gate);
    }
  }

  return { redeem, saved, waiting, sync: download };
}

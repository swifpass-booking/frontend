'use client';

import { useEffect } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { uploadScans } from '@/lib/scanQueue';
import { Toaster } from '@/components/ui/sonner';

/** Sends a gate's offline scans from whatever page staff have open. */
function ScanUploader() {
  const { user, token } = useAuth();
  const staff = !!user && user.role !== 'traveller';
  useEffect(() => {
    if (!staff) return;
    const send = () => void uploadScans(token);
    send();
    const id = setInterval(send, 30_000);
    window.addEventListener('online', send);
    return () => {
      clearInterval(id);
      window.removeEventListener('online', send);
    };
  }, [staff, token]);
  return null;
}

/** Everything every page may rely on. Booking-journey and voice state are added by the traveller layout. */
export function Providers({ children }: { children: React.ReactNode }) {
  // Saves the ticket and scanner pages for use with no signal. Not in dev, where it would serve old builds.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage('warm')).catch(() => {});
  }, []);

  return (
    <AuthProvider>
      <ScanUploader />
      {children}
      <Toaster />
    </AuthProvider>
  );
}

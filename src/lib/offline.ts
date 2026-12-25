/** What the app keeps on the device so tickets and the gate still work without a connection. */

const PREFIX = 'swiftpass.offline.';

export function saveOffline(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the app still works online.
  }
}

export function loadOffline<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

/** On sign-out: tickets and passenger lists must not stay on a shared device. Scans still waiting to upload stay. */
export function clearOffline() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX) && k !== PREFIX + 'queue')
    .forEach((k) => localStorage.removeItem(k));
}

/** The request never got a real answer: no network, or the server behind the proxy is down. */
export const isOffline = (e: unknown) => {
  const status = (e as { status?: number }).status;
  return !status || status >= 500;
};

export async function sha256(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

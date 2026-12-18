/** Only a path on this site: `next` comes from the URL, so `//evil.com` or `https:…` must not be followed. */
export const safeNext = (next: string) => (/^\/(?![/\\])[\w\-./]*$/.test(next) ? next : '/');

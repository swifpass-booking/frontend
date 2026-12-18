import { useEffect, useState } from 'react';
import { Markdown } from '@/components/agent/Markdown';

const revealed = new WeakSet<object>(); // replies already typed out: coming back to the page must not replay them

/** A reply that arrived in one piece (built in code, not by the model), typed out like a streamed one. */
export function Typed({ entry, animate, onGrow }: { entry: { text: string }; animate: boolean; onGrow: () => void }) {
  const [parts] = useState(() => entry.text.split(/(\s+)/));
  const [shown, setShown] = useState(() => (animate && !revealed.has(entry) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : parts.length));
  const done = shown >= parts.length;

  useEffect(() => {
    if (done) {
      revealed.add(entry);
      return;
    }
    const step = Math.max(2, Math.ceil(parts.length / 130)); // a long plan still finishes in about 4 s
    const id = setInterval(() => setShown((n) => n + step), 30);
    return () => clearInterval(id);
  }, [done, entry, parts.length]);
  useEffect(() => { if (!done) onGrow(); }, [shown, done, onGrow]);

  return <Markdown>{done ? entry.text : parts.slice(0, shown).join('')}</Markdown>;
}

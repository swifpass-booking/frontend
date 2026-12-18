'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Offer } from '@/types/domain';

import { NE } from '@/lib/i18n';

export type Lang = 'en' | 'ne';
const KEY = 'swiftpass-lang';

interface LangValue { lang: Lang; toggle: () => void }
const LangContext = createContext<LangValue>({ lang: 'en', toggle: () => undefined });

/** Which language names (providers, event titles) are shown in. Remembered per browser; English until the traveller switches. */
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>('en');
  useEffect(() => {
    try {
      if (localStorage.getItem(KEY) === 'ne') setLang('ne');
    } catch {
      /* private window: stay English */
    }
  }, []);
  const toggle = useCallback(() => {
    setLang((l) => {
      const next: Lang = l === 'en' ? 'ne' : 'en';
      try {
        localStorage.setItem(KEY, next);
      } catch {
        /* not remembered */
      }
      return next;
    });
  }, []);
  const value = useMemo(() => ({ lang, toggle }), [lang, toggle]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/** t('English text') -> the Nepali when the traveller chose Nepali and one exists, else the English. */
export function useT() {
  const { lang } = useLang();
  return (en: string) => (lang === 'ne' && NE[en]) || en;
}

/** The provider and title in the chosen language; a name the catalog has no Devanagari for stays English. */
export function useOfferNames(offer: Pick<Offer, 'provider' | 'title' | 'titleNe'>) {
  const { lang } = useLang();
  return {
    provider: (lang === 'ne' && offer.provider.displayNameNe) || offer.provider.displayName,
    title: (lang === 'ne' && offer.titleNe) || offer.title,
  };
}

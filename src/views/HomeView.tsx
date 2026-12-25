'use client';

import { useEffect, useRef, useState } from 'react';
import { fetchFeatured } from '@/api/rest';
import SearchWidget from '@/components/search/SearchWidget';
import ChatComposer from '@/components/agent/ChatComposer';
import { FeaturedOffer } from '@/components/home/FeaturedOffer';
import { Destinations, Faq, PopularTrips, Promo, Statement, Stats, Stories } from '@/components/home/HomeSections';
import { PageContainer } from '@/components/shared/PageContainer';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAsync } from '@/hooks/useAsync';
import { useVoice } from '@/context/VoiceContext';
import { useTrip } from '@/context/TripContext';
import { useT } from '@/context/LangContext';

const PROMPTS = [
  'Plan a 3-day trip from Kathmandu to Pokhara under NPR 40,000',
  'Find a lake-view hotel in Pokhara this weekend',
  'Weekend jungle safari in Chitwan',
];

export default function HomeView() {
  const { search, openPlanner } = useTrip();
  const t = useT();
  const { send, start, stop, startOver, supported, phase, log } = useVoice();
  const { data: featured } = useAsync(() => fetchFeatured().catch(() => []), []);
  const [draft, setDraft] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [homeVoice, setHomeVoice] = useState(false); // the mic was tapped here, so the first sentence is taken on this screen
  const spoke = homeVoice && log.some((e) => e.role === 'user');

  // The planner page is where the conversation lives: begin a fresh chat there with what was asked here.
  function plan(text: string) {
    startOver();
    send(text);
    openPlanner();
  }
  function toggleMic() {
    if (homeVoice) {
      stop();
      setHomeVoice(false);
      return;
    }
    startOver();
    setHomeVoice(true);
    start();
  }
  // The sentence was heard: carry the live conversation over to the planner, mic still open.
  useEffect(() => {
    if (spoke) openPlanner();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spoke]);
  // Leaving before anything was said must not leave the mic open.
  const stillListening = useRef(false);
  stillListening.current = homeVoice && !spoke;
  useEffect(() => () => { if (stillListening.current) stop(); }, [stop]);

  const hearing = homeVoice && (phase === 'listening' || phase === 'idle');
  const understanding = homeVoice && (phase === 'transcribing' || phase === 'thinking');

  return (
    <>
      {/* -mt-[72px] slides the photo under the transparent nav (16px padding + 40px row + 16px). */}
      <section className="relative isolate -mt-[72px]">
        <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden>
          <div className="absolute inset-0 bg-[url(/hero.jpg)] bg-cover bg-center brightness-75 saturate-50" />
          <div className="absolute inset-0 bg-gradient-to-b from-navy-950/50 via-navy-950/45 to-navy-950/80" />
          {/* The soft white curve the photo fades into. */}
          <div className="absolute -bottom-16 -left-[10%] h-28 w-[120%] rounded-[50%] bg-background blur-xl" />
        </div>
        <PageContainer width="xl" className="flex flex-col items-center pb-28 pt-28 sm:pt-36">
          <h1 className="mb-8 text-balance text-center text-5xl font-medium tracking-tight text-white drop-shadow-lg sm:text-7xl">{t('Where to next?')}</h1>

          {/* Suggestions float above the box. */}
          <div className="-mx-4 mb-3 self-stretch overflow-x-auto py-2">
            <div className="mx-auto flex w-max gap-1.5 lg:gap-2">
            {PROMPTS.map((p, i) => (
              <Button key={p} variant="glass" onClick={() => plan(t(p))} style={{ animation: `floaty ${5 + i * 0.7}s ease-in-out ${i * 0.5}s infinite` }} className="float-chip h-auto px-2.5 py-2 text-xs font-medium lg:px-4 lg:text-sm">
                {t(p)}
              </Button>
            ))}
            </div>
          </div>

          {/* One search: ask in words or by voice, or pick a kind of trip right under the box to reveal the exact fields. */}
          <Card className="w-full rounded-2xl border-glass-border bg-glass p-3 shadow-popover backdrop-blur-xl sm:p-4">
            <ChatComposer
              draft={draft}
              onDraft={setDraft}
              onSubmit={plan}
              listening={homeVoice && hearing}
              className="bg-glass ring-glass-border [&_input]:text-white [&_input]:placeholder:text-white/80 [&_p]:text-white [&_button[type=button]]:text-white [&_button[type=button]]:hover:bg-white/20 [&_button:disabled]:bg-white/30 [&_button:disabled]:text-white [&>:not(button)_span]:bg-white"
              onMic={toggleMic}
              onStop={toggleMic}
              supported={supported}
              placeholder={t('Ask the AI planner: flights, buses, hotels, events…')}
              status={homeVoice ? t(understanding ? 'Understanding…' : 'Connecting…') : undefined}
            />
            <SearchWidget bare collapsible onSearch={search} />
          </Card>
        </PageContainer>
      </section>

      {!!featured?.length && (
        <PageContainer width="xl" className="pb-0 pt-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-2xl font-medium tracking-tight text-navy-950">{t('Coming up')}</h2>
            {featured.length > 3 && (
              <Button variant="link" size="sm" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)} className="h-auto p-0 text-slate-500">
                {t(showAll ? 'Show less' : 'View all')}
              </Button>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">{(showAll ? featured : featured.slice(0, 3)).map((o) => <FeaturedOffer key={o.offerId} offer={o} onSearch={search} />)}</div>
        </PageContainer>
      )}

      <PopularTrips onSearch={search} />
      <Statement />
      <Stats />
      <Destinations onSearch={search} />
      <Stories />
      <Faq />
      <Promo />
    </>
  );
}

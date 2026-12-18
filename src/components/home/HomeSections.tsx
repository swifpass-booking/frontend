'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { PageContainer } from '@/components/shared/PageContainer';
import { useT } from '@/context/LangContext';
import { cn } from '@/lib/utils';
import type { SearchCriteria, TravelMode } from '@/types/domain';

type Search = { onSearch: (c: SearchCriteria) => void };
type Credit = { by: string; license: string; source: string };
interface Place extends Credit { title: string; city: string; blurb: string; mode: TravelMode; photo: string }

// Photos are openly licensed, so each card carries its credit and source link.
const TRIPS: Place[] = [
  { title: 'Lakeside weekend', city: 'Pokhara', blurb: 'Boats on Phewa lake and a room facing the hills.', mode: 'hotel', photo: '/trips/lake.jpg', by: 'RyanTsui729', license: 'CC BY', source: 'https://www.flickr.com/photos/80207407@N05/7655529060' },
  { title: 'Jungle safari', city: 'Chitwan', blurb: 'Resort stays on the edge of rhino country.', mode: 'resort', photo: '/trips/safari.jpg', by: 'John Pavelka', license: 'CC BY', source: 'https://www.flickr.com/photos/28705377@N04/3873374624' },
  { title: 'Valley heritage', city: 'Kathmandu', blurb: 'Stupas and old squares, with a hotel in the city.', mode: 'hotel', photo: '/trips/heritage.jpg', by: 'jmhullot', license: 'CC BY', source: 'https://www.flickr.com/photos/32856635@N00/15532477284' },
  { title: 'Pilgrim route', city: 'Lumbini', blurb: 'A bus to the birthplace of the Buddha.', mode: 'bus', photo: '/trips/pilgrimage.jpg', by: 'krebsmaus07', license: 'CC BY', source: 'https://www.flickr.com/photos/13891036@N07/5105479468' },
];

interface Destination extends Place { tag: 'Nature' | 'Culture' }
const DESTINATIONS: Destination[] = [
  { title: 'Pokhara', city: 'Pokhara', tag: 'Nature', blurb: 'Lake-view stays under the Annapurnas', mode: 'hotel', photo: '/destinations/pokhara.jpg', by: 'Vyacheslav Argenberg', license: 'CC BY', source: 'https://commons.wikimedia.org/w/index.php?curid=114855848' },
  { title: 'Kathmandu', city: 'Kathmandu', tag: 'Culture', blurb: 'Stupas, old squares and city hotels', mode: 'hotel', photo: '/destinations/kathmandu.jpg', by: 'jmhullot', license: 'CC BY', source: 'https://www.flickr.com/photos/32856635@N00/16095442425' },
  { title: 'Chitwan', city: 'Chitwan', tag: 'Nature', blurb: 'Jungle resorts and rhino country', mode: 'resort', photo: '/destinations/chitwan.jpg', by: 'reisdier', license: 'CC BY', source: 'https://www.flickr.com/photos/138134374@N06/24296733846' },
  { title: 'Lumbini', city: 'Lumbini', tag: 'Culture', blurb: 'Buses to the birthplace of the Buddha', mode: 'bus', photo: '/destinations/lumbini.jpg', by: 'kudumomo', license: 'CC BY', source: 'https://www.flickr.com/photos/9751325@N02/6339570058' },
  { title: 'Janakpur', city: 'Janakpur', tag: 'Culture', blurb: 'Janaki Mandir and the Mithila heartland', mode: 'bus', photo: '/destinations/janakpur.jpg', by: 'Baap8969', license: 'CC0', source: 'https://commons.wikimedia.org/w/index.php?curid=165637971' },
];

// Placeholder copy, labelled as such on the page. Replace with real reviews; never drop the label before then.
const STORIES = [
  { photo: '/destinations/pokhara.jpg', who: 'Sample traveller 1', text: 'Booked the bus and the lake hotel in one checkout.' },
  { photo: '/destinations/chitwan.jpg', who: 'Sample traveller 2', text: 'Asked by voice and got a safari plan in Nepali.' },
  { photo: '/destinations/janakpur.jpg', who: 'Sample traveller 3', text: 'One QR per person made the gate quick.' },
  { photo: '/destinations/kathmandu.jpg', who: 'Sample traveller 4', text: 'Found my ticket again with just the reference and phone.' },
];

const STATS = [
  { value: '8', title: 'Kinds of booking', body: 'Flights, international flights, buses, trains, events, hotels, resorts and event halls.' },
  { value: '<2s', title: 'Gate scans', body: 'Offline-capable validation, even when the venue has no signal.' },
  { value: '1', title: 'Checkout for every leg', body: 'One booking, and a server-signed QR ticket for each guest.' },
];

const FAQS = [
  { q: 'Do I need an account to book?', a: 'No. You can book as a guest, then download the ticket from the confirmation page. To see it again later, sign in and find it under My tickets with its reference and your phone number.' },
  { q: 'How can I pay?', a: 'eSewa, Khalti, Fonepay or card through Stripe. This prototype runs them in test mode, so no real money moves.' },
  { q: 'Can I cancel or change a booking?', a: 'There is no self-service cancel or change yet.' },
  { q: 'Can I search by voice or in Nepali?', a: 'Yes. Tap the mic on the search box, and use the language button in the top bar to switch to Nepali.' },
  { q: 'How does my ticket work at the gate?', a: 'Every guest gets a signed QR code. Staff scan it, and copies or reshared screenshots are rejected.' },
];

function Heading({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      {eyebrow && <p className="mb-2 text-sm text-slate-500">{eyebrow}</p>}
      <h2 className="text-balance text-3xl font-medium tracking-tight text-navy-950 sm:text-5xl">{title}</h2>
      {subtitle && <p className="mt-3 text-sm leading-relaxed text-slate-500">{subtitle}</p>}
    </div>
  );
}

function PhotoCredit({ c, className }: { c: Credit; className?: string }) {
  return <a href={c.source} target="_blank" rel="noreferrer" className={cn('mt-1.5 block text-[11px] text-slate-400 hover:underline', className)}>Photo: {c.by}, {c.license}</a>;
}

// Tomorrow in Nepal: by evening, today has nothing left to book.
function searchFor({ city, mode }: Place): SearchCriteria {
  const date = new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' });
  return mode === 'bus' ? { mode, from: '', to: city, city: '', date, passengers: 1 } : { mode, from: '', to: '', city, date, passengers: 1 };
}

export function PopularTrips({ onSearch }: Search) {
  const t = useT();
  return (
    <PageContainer id="trips" width="full" className="scroll-mt-20 py-16">
      <Heading title={t('Popular trips')} subtitle={t('Four ways to spend a few days in Nepal. Book one and see what is open tomorrow.')} />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {TRIPS.map((p) => (
          <article key={p.title} className="flex flex-col">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.photo} alt="" loading="lazy" className="aspect-[4/5] w-full rounded-3xl object-cover" />
            <PhotoCredit c={p} />
            <p className="mt-2 text-xs text-slate-500">{t(p.city)}, {t('Nepal')}</p>
            <h3 className="mt-1 text-xl font-medium tracking-tight text-navy-950">{t(p.title)}</h3>
            <p className="mt-1 text-sm text-slate-500">{t(p.blurb)}</p>
            <div className="mt-auto pt-4"><Button variant="outline" onClick={() => onSearch(searchFor(p))}>{t('Book now')}</Button></div>
          </article>
        ))}
      </div>
    </PageContainer>
  );
}

export function Statement() {
  const t = useT();
  return (
    <PageContainer id="about" width="lg" className="scroll-mt-20 py-20 text-center">
      <p className="text-sm text-slate-500">{t('About Swiftpass')}</p>
      <h2 className="mt-4 text-balance text-4xl font-medium tracking-tight text-navy-950 sm:text-6xl">{t('We make planning effortless so you can focus on what really matters')}</h2>
      <p className="mx-auto mt-8 max-w-xl text-sm leading-relaxed text-slate-500">{t('Swiftpass books flights, buses, trains, hotels, resorts, event halls and tickets in one place. Ask by voice or text, pay once, and carry a signed QR ticket for every guest.')}</p>
    </PageContainer>
  );
}

/** Ticket stubs over a photo: a bite out of each side where the stub tears off. */
const NOTCHES = 'radial-gradient(circle 14px at 0 62%, #0000 97%, #000) left / 51% 100% no-repeat, radial-gradient(circle 14px at 100% 62%, #0000 97%, #000) right / 51% 100% no-repeat';

export function Stats() {
  const t = useT();
  return (
    <section className="bg-[url(/trips/lake.jpg)] bg-cover bg-center">
      <div className="bg-navy-950/45">
        <PageContainer width="xl" className="grid gap-4 py-20 sm:grid-cols-3">
          {STATS.map((s) => (
            <div key={s.title} className="flex flex-col rounded-2xl bg-white p-6" style={{ mask: NOTCHES }}>
              <p className="pb-10 text-7xl font-medium tracking-tighter text-navy-950">{s.value}</p>
              <div className="border-t border-dashed border-slate-300 pt-5">
                <p className="text-sm font-bold text-navy-950">{t(s.title)}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">{t(s.body)}</p>
              </div>
            </div>
          ))}
        </PageContainer>
      </div>
    </section>
  );
}

export function Destinations({ onSearch }: Search) {
  const t = useT();
  const [tag, setTag] = useState<'All' | Destination['tag']>('All');
  return (
    <PageContainer id="destinations" width="full" className="scroll-mt-20 py-16">
      <Heading title={t('Discover Nepal')} subtitle={t('Pick a place to see what is bookable there')} />
      <div className="mb-6 flex flex-wrap justify-center gap-2">
        {(['All', 'Nature', 'Culture'] as const).map((k) => (
          <Button key={k} size="sm" variant={tag === k ? 'default' : 'outline'} aria-pressed={tag === k} onClick={() => setTag(k)}>{t(k)}</Button>
        ))}
      </div>
      <div className="flex snap-x gap-4 overflow-x-auto pb-3 lg:justify-center lg:overflow-visible">
        {DESTINATIONS.filter((d) => tag === 'All' || d.tag === tag).map((d) => (
          // mx-auto on the ends centres a short row without cutting off a long one.
          <div key={d.title} className="w-72 shrink-0 snap-start first:ml-auto last:mr-auto lg:w-0 lg:max-w-72 lg:shrink lg:grow lg:first:ml-0 lg:last:mr-0">
            <button onClick={() => onSearch(searchFor(d))} className="group relative block h-96 w-full overflow-hidden rounded-3xl text-left">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.photo} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-105" />
              <span className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/15 to-transparent" />
              <span className="absolute inset-x-0 bottom-0 p-5 text-white">
                <span className="block text-2xl font-medium tracking-tight">{t(d.title)}</span>
                <span className="mt-1 block text-sm text-white/80">{t(d.blurb)}</span>
                <span className="mt-4 inline-block rounded-full bg-white/20 px-3 py-1 text-xs backdrop-blur-md">{t(d.tag)}</span>
              </span>
            </button>
            <PhotoCredit c={d} className="text-right" />
          </div>
        ))}
      </div>
    </PageContainer>
  );
}

export function Stories() {
  const t = useT();
  return (
    <PageContainer width="full" className="py-16">
      <Heading eyebrow={t('Sample stories, not real reviews yet')} title={t('Moments that make a journey unforgettable')} />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STORIES.map((s, i) => (
          <figure key={s.who} className={cn('rounded-2xl bg-white p-3 shadow-popover', i % 2 ? 'rotate-2' : '-rotate-2')}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.photo} alt="" loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
            <figcaption className="px-1 pb-2 pt-3">
              <p className="font-medium text-navy-950">{t(s.who)}</p>
              <p className="mt-1 text-sm text-slate-500">{t(s.text)}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </PageContainer>
  );
}

export function Faq() {
  const t = useT();
  return (
    <PageContainer id="faq" width="md" className="scroll-mt-20 py-16">
      <Heading title={t('Frequently asked questions')} />
      <div className="flex flex-col gap-2">
        {FAQS.map((f, i) => (
          <details key={f.q} name="faq" open={i === 0} className="group rounded-2xl border border-border bg-white px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-navy-950 [&::-webkit-details-marker]:hidden">
              {t(f.q)}
              <span aria-hidden className="text-xl leading-none transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-slate-500">{t(f.a)}</p>
          </details>
        ))}
      </div>
    </PageContainer>
  );
}

export function Promo() {
  const t = useT();
  return (
    <section className="bg-[url(/hero.jpg)] bg-cover bg-bottom">
      <div className="bg-gradient-to-b from-navy-950/40 to-navy-950 px-4 py-28 text-center text-white">
        <h2 className="text-balance text-4xl font-medium tracking-tight sm:text-6xl">{t('Your next trip starts here')}</h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-white/80">{t('Tell the AI planner where you want to go.')}</p>
        <Button asChild variant="outline" className="mt-6 border-0"><Link href="/planner">{t('Plan my trip')}</Link></Button>
      </div>
    </section>
  );
}

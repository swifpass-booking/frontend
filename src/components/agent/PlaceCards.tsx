'use client';

import { useRef, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { useLang, useT } from '@/context/LangContext';
import type { AgentPlace } from '@/types/agent';

const price = (p: AgentPlace) =>
  p.priceMinRupees != null
    ? `NPR ${p.priceMinRupees.toLocaleString()}${p.priceMaxRupees && p.priceMaxRupees !== p.priceMinRupees ? `–${p.priceMaxRupees.toLocaleString()}` : ''}`
    : p.priceText || null;

const mapUrl = (p: AgentPlace) => `https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=17/${p.latitude}/${p.longitude}`;

/** The restaurants and sights the guide agent listed. Shows only what the data holds: no price or rating appears unless a source gave one. */
export default function PlaceCards({ places }: { places: AgentPlace[] }) {
  const { lang } = useLang();
  const t = useT();
  const row = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * 280, behavior: 'smooth' });
  return (
    <div className="group relative">
    <div ref={row} className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]" role="list" aria-label={t('Places')}>
      {places.map((p, i) => {
        const cost = price(p);
        const tags = (p.tags ?? []).slice(0, 3);
        return (
          <Card key={`${p.name}-${i}`} role="listitem" className="w-64 shrink-0 snap-start space-y-2 overflow-hidden p-0 sm:w-72">
            <Photo place={p} />
            <div className="space-y-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold text-navy-950">{lang === 'ne' && p.nameNe ? p.nameNe : p.name}</h3>
              {p.rating != null && <Badge variant="success" title={p.ratingSource ? `Rating from ${p.ratingSource}` : undefined}>{p.rating}/5{p.reviewCount ? ` (${p.reviewCount})` : ''}</Badge>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {p.kind && <Badge variant="brand">{t(p.kind === 'restaurant' ? 'Food' : 'Sight')}</Badge>}
              {tags.map((tag) => <Badge key={tag}>{t(tag)}</Badge>)}
            </div>
            {(lang === 'ne' && p.descriptionNe ? p.descriptionNe : p.description) && <p className="line-clamp-3 text-sm text-slate-600">{lang === 'ne' && p.descriptionNe ? p.descriptionNe : p.description}</p>}
            <dl className="space-y-0.5 text-sm text-slate-600">
              {p.openingHours && <div><dt className="inline font-medium">{t('Hours: ')}</dt><dd className="inline">{p.openingHours}</dd></div>}
              {cost && <div><dt className="inline font-medium">{t('Price: ')}</dt><dd className="inline">{t(cost)}</dd></div>}
            </dl>
            <div className="flex gap-3 text-sm">
              {p.latitude != null && p.longitude != null && <a href={mapUrl(p)} target="_blank" rel="noopener noreferrer" className="text-brand-blue hover:underline">{t('Map')}</a>}
              {p.website && /^https?:\/\//.test(p.website) && <a href={p.website} target="_blank" rel="noopener noreferrer" className="text-brand-blue hover:underline">{t('Website')}</a>}
            </div>
            </div>
          </Card>
        );
      })}
    </div>
    {places.length > 1 && (
      <>
        <button type="button" aria-label={t('Previous')} onClick={() => scroll(-1)} className="absolute left-0 top-16 hidden h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-slate-200 bg-white shadow md:flex"><ChevronLeftIcon className="h-5 w-5" /></button>
        <button type="button" aria-label={t('Next')} onClick={() => scroll(1)} className="absolute right-0 top-16 hidden h-9 w-9 translate-x-1/2 items-center justify-center rounded-full border border-slate-200 bg-white shadow md:flex"><ChevronRightIcon className="h-5 w-5" /></button>
      </>
    )}
    </div>
  );
}

/** The place's photo, or a plain tinted block when there is none or it fails to load, so every card in the row has the same height. */
function Photo({ place }: { place: AgentPlace }) {
  const [broken, setBroken] = useState(false);
  const ok = place.imageUrl && /^https:\/\//.test(place.imageUrl) && !broken;
  return ok ? (
    <div className="relative">
      <img src={place.imageUrl} alt={place.name} loading="lazy" onError={() => setBroken(true)} className="h-40 w-full object-cover" />
      {place.imageCredit && <span className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-2 py-0.5 text-[10px] text-white">Photo: {place.imageCredit}</span>}
    </div>
  ) : (
    <div aria-hidden className="flex h-40 w-full items-center justify-center bg-gradient-to-br from-sky-100 to-blue-200 text-4xl font-semibold text-blue-400">{place.name.slice(0, 1).toUpperCase()}</div>
  );
}

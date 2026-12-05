'use client';

import { useState } from 'react';
import Image from 'next/image';
import SectionHeading from '@/components/SectionHeading';
import CardSlider from '@/components/CardSlider';
import { SLIDER_CARD } from '@/lib/slider';
import { CONTACTS, type ContactKey } from '@/lib/contacts';

/**
 * Current promotions, shown as the property publishes them.
 *
 * The property markets these as finished artwork, and each piece carries its
 * own dates, prices, inclusions and booking number. So the artwork is the
 * offer: retyping it into prose would create a second version that goes stale
 * the week an offer changes, and these are commercial terms we do not own.
 *
 * Offers arrive from the database. This component held its own hard-coded list
 * with written-up descriptions, which is how the site ended up advertising
 * things the property had never said.
 */

export interface PromotionCard {
  slug: string;
  title: string;
  category: string;
  image: string;
  departmentKey: string;
}

interface Props {
  offers: PromotionCard[];
}

const TABS: { key: string; name: string; desk: ContactKey }[] = [
  { key: 'all', name: 'All offers', desk: 'reservations' },
  { key: 'accommodation', name: 'Accommodation', desk: 'reservations' },
  { key: 'dining', name: 'La Cabana', desk: 'dining' },
  { key: 'spa', name: 'Spa & Salon', desk: 'spa' },
  { key: 'health-club', name: 'Health Club', desk: 'reservations' },
  { key: 'events', name: 'Celebrations', desk: 'dining' },
];

export default function OffersShowcase({ offers }: Props) {
  const available = TABS.filter(
    (t) => t.key === 'all' || offers.some((o) => o.category === t.key),
  );
  const [active, setActive] = useState(available[0]?.key ?? 'all');

  if (available.length === 0) return null;

  const shown = active === 'all' ? offers : offers.filter((o) => o.category === active);
  const desk = available.find((t) => t.key === active)?.desk ?? 'reservations';
  const contact = CONTACTS[desk];

  return (
    <section id="offers" className="py-20 bg-surface-page border-y border-hairline/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeading title="Offers & Specials" subtitle="Current promotions" />

        <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Offer categories">
          {available.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active === t.key}
              onClick={() => setActive(t.key)}
              className={`rounded-pill border px-4 py-2 text-xs font-semibold transition-colors ${
                active === t.key
                  ? 'bg-brand-bronze-ink text-ink-on-scrim border-brand-bronze-ink'
                  : 'bg-surface-raised text-ink-secondary border-hairline hover:border-brand-antique'
              }`}
            >
              {t.name}
              <span className="ml-1.5 opacity-60">
                {t.key === 'all' ? offers.length : offers.filter((o) => o.category === t.key).length}
              </span>
            </button>
          ))}
        </div>

        {/* A slider rather than a grid: La Cabana alone runs to eight offers,
            and a grid of eight pushes everything below it off the page. The
            track is scroll-snapped, so swipe and trackpad work natively and
            the arrows are an extra for pointer users. */}
        <div className="mt-8">
          <CardSlider
            key={active}
            count={shown.length}
            perView={3}
            hint="Swipe for more offers"
            autoPlay
          >
            {shown.map((o) => (
              <figure
                key={o.slug}
                className={`${SLIDER_CARD} rounded-md overflow-hidden border border-hairline bg-surface-raised`}
              >
              {/* The artwork is square and carries all the detail, so it is
                  shown whole rather than cropped to a banner. */}
                <Image
                  src={o.image}
                  alt={`${o.title} — promotional details including dates, prices and booking number`}
                  width={900}
                  height={900}
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="w-full h-auto"
                />
                <figcaption className="p-4 border-t border-hairline">
                  <h3 className="font-serif text-base text-ink-primary">{o.title}</h3>
                </figcaption>
              </figure>
            ))}
          </CardSlider>
        </div>

        <p className="mt-8 text-xs text-ink-muted max-w-2xl leading-relaxed">
          Dates, prices and conditions are printed on each offer. To book, call{' '}
          <a href={`tel:+${contact.e164}`} className="text-brand-bronze-ink underline">
            {contact.phone}
          </a>{' '}
          ({contact.label}). Offers are seasonal and may be withdrawn or changed.
        </p>
      </div>
    </section>
  );
}

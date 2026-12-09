import { Icon } from '@/components/Icons';
import CardSlider from '@/components/CardSlider';
import { SLIDER_CARD } from '@/lib/slider';

/**
 * Published guest reviews.
 *
 * Every card is somebody else's words: a real name, the month they posted, and
 * a link to the review on the platform that published it. Nothing here is
 * written by us, and there is no way to add an unsourced quote — the schema
 * requires a name and a source URL on every row.
 *
 * Scores are a snapshot, not a live feed, so the section says when they were
 * read. A rating that silently goes stale is worse than one with a date on it.
 */

export interface ReviewCard {
  id: string;
  guestName: string;
  quote: string;
  rating: number | null;
  stayDate: string | null;
  sourcePlatform: string;
  sourceUrl: string;
}

export interface ReviewSource {
  key: string;
  name: string;
  rating: number;
  reviewCount: number;
  url: string;
}

interface Props {
  reviews: ReviewCard[];
  sources: readonly ReviewSource[];
  /** When the scores below were read off the listings. */
  readOn: string;
}

function Stars({ rating }: { rating: number }) {
  const full = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => (
        <span
          key={i}
          className={`inline-block w-2 h-2 rounded-pill ${
            i < full ? 'bg-brand-bronze-ink' : 'bg-hairline'
          }`}
        />
      ))}
    </span>
  );
}

/** "Nov 2026" reads better on a review card than a full date. */
function monthOf(iso: string | null) {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export default function GuestReviews({ reviews, sources, readOn }: Props) {
  if (reviews.length === 0 && sources.length === 0) return null;

  return (
    <section id="reviews" className="py-20 bg-surface-page border-y border-hairline/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="font-serif text-3xl text-ink-primary">What guests say</h2>
          <p className="mt-2 text-[11px] uppercase tracking-wider text-ink-muted">
            Published on Tripadvisor, not collected here
          </p>
        </div>

        {/* The scores, each linking to the listing it was read from. */}
        {sources.length > 0 && (
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            {sources.map((s) => (
              <a
                key={s.key}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-md border border-hairline bg-surface-raised px-5 py-3 hover:border-brand-antique transition-colors"
              >
                <Icon name="tripadvisor" size="1.3em" />
                <span className="text-left">
                  <span className="block text-[13px] font-semibold text-ink-primary">{s.name}</span>
                  <span className="flex items-center gap-2 text-[11px] text-ink-secondary">
                    <span className="font-semibold tabular-nums text-brand-bronze-ink">
                      {s.rating.toFixed(1)}
                    </span>
                    <Stars rating={s.rating} />
                    <span className="tabular-nums">{s.reviewCount} reviews</span>
                  </span>
                </span>
              </a>
            ))}
          </div>
        )}

        {reviews.length > 0 && (
          <div className="mt-10">
            <CardSlider
              count={reviews.length}
              perView={3}
              autoPlay
              hint="Swipe for more reviews"
            >
              {reviews.map((r) => {
                const when = monthOf(r.stayDate);
                return (
                  <figure
                    key={r.id}
                    className={`${SLIDER_CARD} rounded-md border border-hairline bg-surface-raised p-6 flex flex-col gap-3`}
                  >
                    <div className="flex items-center gap-2">
                      {r.rating != null && <Stars rating={r.rating} />}
                      {r.rating != null && (
                        <span className="sr-only">{r.rating} out of 5</span>
                      )}
                    </div>

                    <blockquote className="text-sm text-ink-secondary leading-relaxed">
                      {r.quote}
                    </blockquote>

                    <figcaption className="mt-auto pt-2 text-[11px] text-ink-muted">
                      <span className="font-semibold text-ink-primary">{r.guestName}</span>
                      {when && <span> &middot; {when}</span>}
                      <a
                        href={r.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 block text-brand-bronze-ink hover:underline"
                      >
                        Read on {r.sourcePlatform}
                      </a>
                    </figcaption>
                  </figure>
                );
              })}
            </CardSlider>
          </div>
        )}

        <p className="mt-8 text-center text-[11px] text-ink-muted max-w-2xl mx-auto leading-relaxed">
          Reviews are written by guests and published by Tripadvisor. Scores were read on{' '}
          {readOn}; follow a link above for the current rating and every review.
        </p>
      </div>
    </section>
  );
}

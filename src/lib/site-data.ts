import 'server-only';
import { cache } from 'react';
import { and, asc, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  amenities, departments, distances, faqs, offers, property,
  roomTypeAmenities, roomTypeImages, roomTypes, testimonials,
} from '@/db/schema';
import { getSettings } from './settings';
import { gate, gateOne } from './verification';

/**
 * The public site's read layer.
 *
 * Every guest-facing page loads its content through here, so there is exactly
 * one place where content is fetched, verification is applied and money is
 * formatted. Before this existed the homepage, the search bar, the apartment
 * pages and the availability API each carried their own copy of the room data
 * and had already drifted apart.
 *
 * `cache()` dedupes within a single request: the homepage asks for room types
 * several times and the database is hit once.
 */

export interface ApartmentCard {
  id: string;
  slug: string;
  name: string;
  bedrooms: number;
  maxOccupancy: number;
  /** "2 Guests" — the card's own phrasing. */
  capacity: string;
  image: string;
  imageAlt: string;
  description: string;
  shortDescription: string;
  features: string[];
  /** Whole currency units, ready to print. Null when the rate may not show. */
  price: number | null;
  originalPrice: number | null;
  currency: string;
  /** True when a rate exists but verification withholds it. */
  priceWithheld: boolean;
  swiftbookRoomId: string | null;
  virtualTourUrl: string | null;
  bedConfiguration: string | null;
  sizeSqm: number | null;
  images: { url: string; alt: string }[];
  amenities: { key: string; name: string; category: string }[];
}

const toMajor = (minor: number | null | undefined) =>
  minor == null ? null : Math.round(minor / 100);

/**
 * Card feature chips.
 *
 * Composed from what the property actually publishes — its own amenity list,
 * plus a bed configuration where one exists — rather than written as
 * marketing copy. The previous hard-coded version claimed things like
 * "Panoramic City Views" and "Laundry" that are published nowhere.
 */
function deriveFeatures(
  roomAmenities: { key: string; name: string; category: string }[],
  bedConfiguration: string | null,
): string[] {
  const out: string[] = [];
  if (bedConfiguration) out.push(bedConfiguration);

  const preferred = ['equipped-kitchen', 'outdoor-balcony', 'satellite-tv', 'air-conditioning', 'high-speed-wifi'];
  for (const key of preferred) {
    if (out.length >= 4) break;
    const found = roomAmenities.find((a) => a.key === key);
    if (found) out.push(found.name);
  }
  return out;
}

export const getProperty = cache(async () => {
  const db = await getDb();
  const [row] = await db.select().from(property).limit(1);
  return row ?? null;
});

export const getApartments = cache(async (): Promise<ApartmentCard[]> => {
  const db = await getDb();
  const settings = await getSettings();
  const enforce = settings.enforceVerifiedContent;

  const rows = await db
    .select()
    .from(roomTypes)
    .where(eq(roomTypes.published, true))
    .orderBy(asc(roomTypes.sortOrder));

  const visible = gate(rows, enforce);

  const [allImages, links, allAmenities] = await Promise.all([
    db.select().from(roomTypeImages).orderBy(asc(roomTypeImages.sortOrder)),
    db.select().from(roomTypeAmenities),
    db.select().from(amenities).orderBy(asc(amenities.sortOrder)),
  ]);

  const amenityById = new Map(allAmenities.map((a) => [a.id, a]));

  return visible.map((r) => {
    const images = allImages
      .filter((i) => i.roomTypeId === r.id)
      .map((i) => ({ url: i.url, alt: i.alt }));

    const roomAmenities = links
      .filter((l) => l.roomTypeId === r.id)
      .map((l) => amenityById.get(l.amenityId))
      .filter((a): a is typeof allAmenities[number] => Boolean(a))
      .map((a) => ({ key: a.key, name: a.name, category: a.category }));

    // A rate is a commercial term: it is withheld, not guessed, when the
    // record has not been signed off and enforcement is on.
    const rateAllowed = !enforce || r.verification === 'verified';
    const hasRate = r.fromPriceMinor != null;

    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      bedrooms: r.bedrooms ?? 0,
      maxOccupancy: r.maxOccupancy ?? 0,
      capacity: `${r.maxOccupancy ?? 0} ${r.maxOccupancy === 1 ? 'Guest' : 'Guests'}`,
      image: r.heroImage ?? images[0]?.url ?? '/media/wampewo-aerial.jpg',
      imageAlt: images[0]?.alt ?? r.name,
      description: r.description ?? '',
      shortDescription: r.shortDescription ?? '',
      features: deriveFeatures(roomAmenities, r.bedConfiguration),
      price: rateAllowed ? toMajor(r.fromPriceMinor) : null,
      originalPrice: rateAllowed ? toMajor(r.rackPriceMinor) : null,
      currency: r.fromPriceCurrency ?? 'USD',
      priceWithheld: hasRate && !rateAllowed,
      swiftbookRoomId: r.swiftbookRoomId,
      virtualTourUrl: r.virtualTourUrl,
      bedConfiguration: r.bedConfiguration,
      sizeSqm: r.sizeSqm,
      images,
      amenities: roomAmenities,
    };
  });
});

export const getApartment = cache(async (slug: string): Promise<ApartmentCard | null> => {
  const all = await getApartments();
  return all.find((a) => a.slug === slug) ?? null;
});

/** Every published slug, for generateStaticParams. */
export const getApartmentSlugs = cache(async (): Promise<string[]> => {
  const db = await getDb();
  const rows = await db
    .select({ slug: roomTypes.slug })
    .from(roomTypes)
    .where(eq(roomTypes.published, true));
  return rows.map((r) => r.slug);
});

export const getDepartments = cache(async () => {
  const db = await getDb();
  return db.select().from(departments).orderBy(asc(departments.sortOrder));
});

/** One department by key, for a page that must route to a specific desk. */
export const getDepartment = cache(async (key: string) => {
  const all = await getDepartments();
  return all.find((d) => d.key === key) ?? null;
});

export const getDistances = cache(async () => {
  const db = await getDb();
  const settings = await getSettings();
  const rows = await db.select().from(distances).orderBy(asc(distances.sortOrder));
  return gate(rows, settings.enforceVerifiedContent);
});

export const getFaqs = cache(async (category?: string) => {
  const db = await getDb();
  const settings = await getSettings();
  const rows = await db
    .select()
    .from(faqs)
    .where(category ? and(eq(faqs.published, true), eq(faqs.category, category)) : eq(faqs.published, true))
    .orderBy(asc(faqs.sortOrder));
  return gate(rows, settings.enforceVerifiedContent);
});

export const getAmenities = cache(async () => {
  const db = await getDb();
  const settings = await getSettings();
  const rows = await db.select().from(amenities).orderBy(asc(amenities.sortOrder));
  return gate(rows, settings.enforceVerifiedContent);
});

/**
 * The minimum the client-side booking bar needs. Kept deliberately small: it
 * crosses the server/client boundary, so it carries no descriptions, no
 * images and nothing unpublished.
 */
export interface BookingOption {
  slug: string;
  name: string;
  shortName: string;
  price: number | null;
  maxOccupancy: number;
}

const SHORT_NAMES: Record<string, string> = {
  'one-bedroom-deluxe-apartment': '1 Bedroom Deluxe',
  'one-bedroom-superior-apartment': '1 Bedroom Superior',
  'two-bedroom-deluxe-apartment': '2 Bedroom Deluxe',
  'two-bedroom-superior-apartment': '2 Bedroom Superior',
  'three-bedroom-apartment': '3 Bedroom Apartment',
  'three-bedroom-villa': '3 Bedroom Villa',
  'penthouse-apartment': 'Penthouse',
};

export const getBookingOptions = cache(async (): Promise<BookingOption[]> => {
  const all = await getApartments();
  return all.map((a) => ({
    slug: a.slug,
    name: a.name,
    shortName: SHORT_NAMES[a.slug] ?? a.name,
    price: a.price,
    maxOccupancy: a.maxOccupancy,
  }));
});

export { gateOne };

/**
 * Current promotions, for the offers section. Published rows only, newest
 * category ordering preserved from the seed.
 */
export const getPromotions = cache(async () => {
  const db = await getDb();
  const settings = await getSettings();
  const rows = await db
    .select()
    .from(offers)
    .where(eq(offers.published, true))
    .orderBy(asc(offers.sortOrder));

  return gate(rows, settings.enforceVerifiedContent)
    .filter((o) => Boolean(o.image))
    .map((o) => ({
      slug: o.slug,
      title: o.title,
      category: o.category,
      image: o.image as string,
      departmentKey: o.departmentKey ?? 'reservations',
    }));
});

/**
 * Published guest reviews.
 *
 * Every row carries a name and a link to where it was published, so nothing
 * here can be an unattributable quote we wrote ourselves. Verification gating
 * applies as it does to everything else: an unchecked review does not reach a
 * guest in production.
 */
export const getTestimonials = cache(async () => {
  const db = await getDb();
  const settings = await getSettings();
  const rows = await db
    .select()
    .from(testimonials)
    .where(eq(testimonials.published, true))
    .orderBy(asc(testimonials.sortOrder));

  return gate(rows, settings.enforceVerifiedContent).map((t) => ({
    id: t.id,
    guestName: t.guestName,
    quote: t.quote,
    rating: t.rating,
    stayDate: t.stayDate ? String(t.stayDate) : null,
    sourcePlatform: t.sourcePlatform,
    sourceUrl: t.sourceUrl,
  }));
});

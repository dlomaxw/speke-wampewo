import { NextResponse } from 'next/server';
import { availabilityFor } from '@/lib/availability';
import { isIsoDate, nightsBetween, todayInKampala } from '@/lib/dates';
import { getApartments } from '@/lib/site-data';
import { getSettings } from '@/lib/settings';
import { buildQuote } from '@/lib/booking';
import { rateLimit } from '@/lib/security';
import { logError } from '@/lib/security';

/**
 * Availability and indicative pricing for a stay.
 *
 * What this does NOT do is claim a room is bookable. While `bookingMode` is
 * `request` — the default, because SwiftBook is still selling these same
 * apartments — the response reports `mode: 'request'` and every result is
 * marked `requestOnly`. The caller must present it as an enquiry, not a
 * confirmed vacancy.
 *
 * Rates come from the pricing engine against the rate calendar. The previous
 * version divided by 1000 or 100 depending on the size of the number, to undo
 * a unit bug in the seed data; that bug is fixed, so money is read straight.
 */
export async function GET(req: Request) {
  try {
    const limit = await rateLimit('availability', { limit: 60, windowSeconds: 60 });
    if (!limit.ok) {
      return NextResponse.json(
        { ok: false, error: 'Too many requests. Please wait a moment.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } },
      );
    }

    const { searchParams } = new URL(req.url);
    const checkIn = searchParams.get('checkIn');
    const checkOut = searchParams.get('checkOut');
    const adults = Math.max(1, Number(searchParams.get('adults') || 2));
    const children = Math.max(0, Number(searchParams.get('children') || 0));
    const rooms = Math.max(1, Number(searchParams.get('rooms') || 1));

    if (!checkIn || !checkOut || !isIsoDate(checkIn) || !isIsoDate(checkOut)) {
      return NextResponse.json(
        { ok: false, error: 'Valid checkIn and checkOut dates (YYYY-MM-DD) are required.' },
        { status: 400 },
      );
    }

    const nights = nightsBetween(checkIn, checkOut);
    if (nights <= 0) {
      return NextResponse.json(
        { ok: false, error: 'Check-out must be after check-in.' },
        { status: 400 },
      );
    }
    if (checkIn < todayInKampala()) {
      return NextResponse.json(
        { ok: false, error: 'Check-in cannot be in the past.' },
        { status: 400 },
      );
    }

    const settings = await getSettings();
    const apartments = await getApartments();
    const guests = adults + children;

    const results = await Promise.all(
      apartments.map(async (apt) => {
        const fits = apt.maxOccupancy * rooms >= guests;

        // Inventory is only meaningful once this application owns it.
        const availability =
          settings.bookingMode === 'native'
            ? await availabilityFor(apt.id, checkIn, checkOut)
            : null;

        let quote: Awaited<ReturnType<typeof buildQuote>>['quote'] | null = null;
        let unavailableReason: string | null = null;
        try {
          ({ quote } = await buildQuote({
            roomTypeId: apt.id,
            checkIn,
            checkOut,
            adults,
            children,
            rooms,
          }));
        } catch (err) {
          unavailableReason = err instanceof Error ? err.message : 'No rate available.';
        }

        return {
          id: apt.id,
          slug: apt.slug,
          name: apt.name,
          bedrooms: apt.bedrooms,
          maxOccupancy: apt.maxOccupancy,
          heroImage: apt.image,
          heroImageAlt: apt.imageAlt,
          shortDescription: apt.shortDescription,
          swiftbookRoomId: apt.swiftbookRoomId,

          nights,
          fitsParty: fits,

          /** Whole currency units, for display. */
          nightlyRate: apt.price,
          rackRate: apt.originalPrice,
          currency: quote?.currency ?? apt.currency,

          /** Minor units, for anything that calculates. */
          subtotalMinor: quote?.accommodationMinor ?? null,
          taxMinor: quote?.taxMinor ?? null,
          totalMinor: quote?.totalMinor ?? null,

          /**
           * In request mode this is "we will check", never "this is free".
           * In native mode it is the real count.
           */
          unitsFree: availability?.minFree ?? null,
          available: settings.bookingMode === 'native' ? Boolean(availability?.available && fits) : null,
          requestOnly: settings.bookingMode !== 'native',
          unavailableReason,
        };
      }),
    );

    return NextResponse.json({
      ok: true,
      mode: settings.bookingMode,
      /** Spelled out so a caller cannot mistake an enquiry for a confirmation. */
      note:
        settings.bookingMode === 'native'
          ? 'Live availability from this property’s own inventory.'
          : 'Indicative only. Reservations confirm availability and the final rate; nothing here is held or booked.',
      checkIn,
      checkOut,
      nights,
      adults,
      children,
      rooms,
      results,
    });
  } catch (error) {
    logError('api.availability', error);
    return NextResponse.json(
      { ok: false, error: 'We could not check availability just now. Please try again.' },
      { status: 500 },
    );
  }
}

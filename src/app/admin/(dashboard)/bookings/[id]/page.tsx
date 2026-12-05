import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { payments } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { bookingDetail } from '@/lib/booking';
import { BOOKING_STATUS_LABELS, PAYMENT_METHOD_LABELS } from '@/lib/constants';
import { formatLongDate, formatStayRange } from '@/lib/dates';
import { formatMoney } from '@/lib/pricing';
import { addBookingNote, cancellationPreview, setStatus } from '../actions';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ changed?: string }>;
}

/** Which statuses a booking may move to, mirroring lib/booking.ts. */
const NEXT: Record<string, { to: string; label: string; tone?: 'danger' }[]> = {
  request: [
    { to: 'confirmed', label: 'Confirm booking' },
    { to: 'declined', label: 'Decline', tone: 'danger' },
    { to: 'cancelled', label: 'Cancel', tone: 'danger' },
  ],
  pending: [
    { to: 'confirmed', label: 'Confirm booking' },
    { to: 'cancelled', label: 'Cancel', tone: 'danger' },
  ],
  confirmed: [
    { to: 'completed', label: 'Mark completed' },
    { to: 'no_show', label: 'Mark no-show', tone: 'danger' },
    { to: 'cancelled', label: 'Cancel', tone: 'danger' },
  ],
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-2.5 border-b border-hairline last:border-0">
      <dt className="text-xs uppercase tracking-wider text-ink-muted shrink-0">{label}</dt>
      <dd className="text-sm text-ink-primary text-right">{children}</dd>
    </div>
  );
}

export default async function BookingDetail({ params, searchParams }: Props) {
  const { id } = await params;
  const { changed } = await searchParams;

  const user = await requireUser();
  if (!can(user.role, 'bookings.view')) notFound();

  const detail = await bookingDetail(id);
  if (!detail) notFound();
  const { booking, rooms, extras, events } = detail;

  const db = await getDb();
  const pays = await db.select().from(payments).where(eq(payments.bookingId, id)).orderBy(asc(payments.createdAt));

  const canAmend = can(user.role, 'bookings.amend');
  const canCancel = can(user.role, 'bookings.cancel');
  const transitions = (NEXT[booking.status] ?? []).filter((t) =>
    t.to === 'cancelled' || t.to === 'declined' ? canCancel : canAmend,
  );

  const preview = booking.status === 'confirmed' || booking.status === 'pending'
    ? await cancellationPreview(id)
    : null;

  const balance = Math.max(0, booking.totalMinor - booking.paidMinor);

  return (
    <div>
      <nav className="text-xs text-ink-muted">
        <Link href="/admin/bookings" className="hover:text-brand-bronze-ink">Bookings</Link>
        <span className="mx-2">/</span>
        <span className="tabular-nums">{booking.reference}</span>
      </nav>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl text-ink-primary tabular-nums">{booking.reference}</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {booking.guestFirstName} {booking.guestLastName} · {formatStayRange(String(booking.checkIn), String(booking.checkOut))}
          </p>
        </div>
        <span className="rounded-pill border border-hairline bg-surface-raised px-3 py-1.5 text-xs font-semibold text-ink-primary">
          {BOOKING_STATUS_LABELS[booking.status] ?? booking.status}
        </span>
      </div>

      {changed && (
        <p className="mt-4 rounded-md border border-hairline bg-surface-raised px-4 py-3 text-xs text-ink-secondary">
          Status updated. The guest is not emailed automatically — send word yourself.
        </p>
      )}

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="rounded-md border border-hairline bg-surface-raised p-5">
            <h2 className="font-serif text-lg text-ink-primary mb-3">The stay</h2>
            <dl>
              <Row label="Arrival">{formatLongDate(String(booking.checkIn))}</Row>
              <Row label="Departure">{formatLongDate(String(booking.checkOut))}</Row>
              <Row label="Nights">{booking.nights}</Row>
              <Row label="Guests">
                {booking.adults} adult{booking.adults === 1 ? '' : 's'}
                {booking.children > 0 && `, ${booking.children} child${booking.children === 1 ? '' : 'ren'}`}
              </Row>
              <Row label="Apartments">{booking.rooms}</Row>
              {rooms.map((r) => (
                <Row key={r.id} label="Category">
                  {r.roomTypeName}
                  {r.ratePlanName && <span className="block text-xs text-ink-muted">{r.ratePlanName}</span>}
                </Row>
              ))}
              {booking.specialRequests && <Row label="Requests">{booking.specialRequests}</Row>}
            </dl>
          </section>

          <section className="rounded-md border border-hairline bg-surface-raised p-5">
            <h2 className="font-serif text-lg text-ink-primary mb-3">Money</h2>
            <dl>
              <Row label="Accommodation">{formatMoney(booking.accommodationMinor, booking.currency)}</Row>
              {booking.extrasMinor > 0 && <Row label="Extras">{formatMoney(booking.extrasMinor, booking.currency)}</Row>}
              {booking.discountMinor > 0 && (
                <Row label="Discount">−{formatMoney(booking.discountMinor, booking.currency)}</Row>
              )}
              {booking.taxMinor > 0 && <Row label="Tax">{formatMoney(booking.taxMinor, booking.currency)}</Row>}
              <Row label="Total"><strong>{formatMoney(booking.totalMinor, booking.currency)}</strong></Row>
              <Row label="Deposit due">{formatMoney(booking.depositDueMinor, booking.currency)}</Row>
              <Row label="Paid">{formatMoney(booking.paidMinor, booking.currency)}</Row>
              <Row label="Balance">
                {balance > 0
                  ? <strong className="text-amber-800">{formatMoney(balance, booking.currency)}</strong>
                  : <span className="text-emerald-800">Settled</span>}
              </Row>
            </dl>

            {extras.length > 0 && (
              <ul className="mt-4 pt-3 border-t border-hairline space-y-1.5">
                {extras.map((e) => (
                  <li key={e.id} className="flex justify-between text-xs text-ink-secondary">
                    <span>{e.name}</span>
                    <span className="tabular-nums">{formatMoney(e.totalMinor, booking.currency)}</span>
                  </li>
                ))}
              </ul>
            )}

            {pays.length > 0 ? (
              <div className="mt-4 pt-3 border-t border-hairline">
                <h3 className="text-xs uppercase tracking-wider text-ink-muted mb-2">Payments</h3>
                {pays.map((p) => (
                  <div key={p.id} className="flex justify-between text-xs text-ink-secondary py-1">
                    <span>
                      {PAYMENT_METHOD_LABELS[p.method ?? ''] ?? p.method ?? 'Payment'}
                      <span className="text-ink-muted"> · {p.status}</span>
                    </span>
                    <span className="tabular-nums">{formatMoney(p.amountMinor, p.currency)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 pt-3 border-t border-hairline text-xs text-ink-muted">
                No payment has been taken through the site.
              </p>
            )}
          </section>

          <section className="rounded-md border border-hairline bg-surface-raised p-5">
            <h2 className="font-serif text-lg text-ink-primary mb-3">History</h2>
            <ol className="space-y-3">
              {events.map((e) => (
                <li key={e.id} className="text-xs border-l-2 border-hairline pl-3">
                  <span className="font-semibold text-ink-primary">
                    {e.fromStatus && e.fromStatus !== e.toStatus
                      ? `${BOOKING_STATUS_LABELS[e.fromStatus] ?? e.fromStatus} → ${BOOKING_STATUS_LABELS[e.toStatus] ?? e.toStatus}`
                      : 'Note'}
                  </span>
                  <span className="text-ink-muted"> · {e.actor}</span>
                  <span className="text-ink-muted"> · {new Date(e.createdAt).toLocaleString('en-GB')}</span>
                  {e.note && <p className="mt-1 text-ink-secondary">{e.note}</p>}
                </li>
              ))}
            </ol>

            <form
              action={async (fd: FormData) => {
                'use server';
                await addBookingNote(id, String(fd.get('note') ?? ''));
              }}
              className="mt-4 pt-3 border-t border-hairline flex gap-2"
            >
              <input
                type="text" name="note" placeholder="Add a note…"
                className="flex-1 rounded-md border border-hairline bg-surface-page px-3 py-2 text-sm focus:outline-none focus:border-brand-antique"
              />
              <button type="submit" className="rounded-md border border-hairline px-3 py-2 text-xs font-semibold text-ink-secondary hover:border-brand-antique">
                Add
              </button>
            </form>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-md border border-hairline bg-surface-raised p-5">
            <h2 className="font-serif text-lg text-ink-primary mb-3">Guest</h2>
            <dl>
              <Row label="Name">{booking.guestFirstName} {booking.guestLastName}</Row>
              <Row label="Email">
                <span className="break-all select-all">{booking.guestEmail}</span>
              </Row>
              {booking.guestPhone && (
                <Row label="Phone"><span className="select-all tabular-nums">{booking.guestPhone}</span></Row>
              )}
              {booking.companyName && <Row label="Company">{booking.companyName}</Row>}
              <Row label="Source">{booking.source}</Row>
              <Row label="Booked">{new Date(booking.createdAt).toLocaleDateString('en-GB')}</Row>
            </dl>
          </section>

          {booking.cancellationSummary && (
            <section className="rounded-md border border-hairline bg-surface-raised p-5">
              <h2 className="font-serif text-lg text-ink-primary mb-2">Cancellation policy</h2>
              <p className="text-xs text-ink-secondary leading-relaxed">{booking.cancellationSummary}</p>
              {preview && (
                <div className="mt-3 pt-3 border-t border-hairline text-xs">
                  <p className="text-ink-secondary">{preview.summary}</p>
                  <p className="mt-2 text-ink-primary">
                    Cancelling now: charge{' '}
                    <strong className="tabular-nums">{formatMoney(preview.penaltyMinor, booking.currency)}</strong>,
                    refund{' '}
                    <strong className="tabular-nums">{formatMoney(preview.refundableMinor, booking.currency)}</strong>.
                  </p>
                  {preview.requiresApproval && (
                    <p className="mt-1.5 text-amber-800">This needs management approval before it is applied.</p>
                  )}
                </div>
              )}
            </section>
          )}

          {transitions.length > 0 ? (
            <section className="rounded-md border border-hairline bg-surface-raised p-5">
              <h2 className="font-serif text-lg text-ink-primary mb-1">Actions</h2>
              <p className="text-[11px] text-ink-muted mb-3">
                Every change is recorded against your account.
              </p>
              <div className="space-y-2">
                {transitions.map((t) => (
                  <form
                    key={t.to}
                    action={async (fd: FormData) => {
                      'use server';
                      await setStatus(id, t.to, String(fd.get('note') ?? ''));
                    }}
                    className="space-y-2"
                  >
                    <input
                      type="text" name="note" placeholder="Reason or note (optional)"
                      className="w-full rounded-md border border-hairline bg-surface-page px-3 py-2 text-xs focus:outline-none focus:border-brand-antique"
                    />
                    <button
                      type="submit"
                      className={`w-full rounded-md px-4 py-2.5 text-xs font-semibold ${
                        t.tone === 'danger'
                          ? 'border border-red-300 text-red-800 hover:bg-red-50'
                          : 'bg-brand-bronze-ink text-ink-on-scrim hover:opacity-90'
                      }`}
                    >
                      {t.label}
                    </button>
                  </form>
                ))}
              </div>
            </section>
          ) : (
            <section className="rounded-md border border-hairline bg-surface-raised p-5">
              <p className="text-xs text-ink-muted">
                {NEXT[booking.status]
                  ? 'Your role cannot change this booking.'
                  : `A ${BOOKING_STATUS_LABELS[booking.status] ?? booking.status} booking is final.`}
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

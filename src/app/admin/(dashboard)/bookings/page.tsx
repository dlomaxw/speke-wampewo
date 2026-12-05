import Link from 'next/link';
import { desc, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { bookings } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { BOOKING_STATUS_LABELS } from '@/lib/constants';
import { formatStayRange } from '@/lib/dates';
import { formatMoney } from '@/lib/pricing';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

interface Props {
  searchParams: Promise<{ status?: string }>;
}

/** Status colour carries meaning, so it is not decorative. */
const TONE: Record<string, string> = {
  request: 'bg-amber-50 text-amber-900 border-amber-200',
  pending: 'bg-amber-50 text-amber-900 border-amber-200',
  confirmed: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  completed: 'bg-slate-100 text-slate-700 border-slate-200',
  cancelled: 'bg-red-50 text-red-900 border-red-200',
  declined: 'bg-red-50 text-red-900 border-red-200',
  expired: 'bg-slate-100 text-slate-600 border-slate-200',
  no_show: 'bg-red-50 text-red-900 border-red-200',
};

export default async function BookingsList({ searchParams }: Props) {
  const user = await requireUser();
  if (!can(user.role, 'bookings.view')) notFound();

  const { status } = await searchParams;
  const db = await getDb();

  const all = await db.select().from(bookings).orderBy(desc(bookings.createdAt)).limit(200);
  const rows = status ? all.filter((b) => b.status === status) : all;

  const counts = await db
    .select({ status: bookings.status, n: sql<number>`count(*)::int` })
    .from(bookings)
    .groupBy(bookings.status);
  const countFor = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;

  const filters = ['request', 'pending', 'confirmed', 'completed', 'cancelled'];

  return (
    <div>
      <h1 className="font-serif text-2xl text-ink-primary">Bookings</h1>
      <p className="mt-2 text-sm text-ink-secondary max-w-2xl">
        Every request and reservation. While the site is in request mode nothing here was
        auto-confirmed — each one is waiting on someone to check availability and reply.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          href="/admin/bookings"
          className={`rounded-pill border px-3.5 py-1.5 text-xs font-semibold ${
            !status ? 'bg-brand-bronze-ink text-ink-on-scrim border-brand-bronze-ink' : 'border-hairline text-ink-secondary'
          }`}
        >
          All <span className="opacity-60">{all.length}</span>
        </Link>
        {filters.map((f) => (
          <Link
            key={f}
            href={`/admin/bookings?status=${f}`}
            className={`rounded-pill border px-3.5 py-1.5 text-xs font-semibold ${
              status === f ? 'bg-brand-bronze-ink text-ink-on-scrim border-brand-bronze-ink' : 'border-hairline text-ink-secondary'
            }`}
          >
            {BOOKING_STATUS_LABELS[f] ?? f} <span className="opacity-60">{countFor(f)}</span>
          </Link>
        ))}
      </div>

      <div className="mt-6 overflow-x-auto rounded-md border border-hairline">
        <table className="w-full text-sm">
          <thead className="bg-surface-raised border-b border-hairline">
            <tr>
              {['Reference', 'Guest', 'Stay', 'Guests', 'Total', 'Paid', 'Status'].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-[11px] uppercase tracking-wider font-semibold text-ink-muted whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id} className="border-b border-hairline last:border-0 hover:bg-surface-raised">
                <td className="px-4 py-3 whitespace-nowrap">
                  <Link href={`/admin/bookings/${b.id}`} className="font-semibold text-brand-bronze-ink hover:underline tabular-nums">
                    {b.reference}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-secondary">
                  {b.guestFirstName} {b.guestLastName}
                  <span className="block text-[11px] text-ink-muted">{b.guestEmail}</span>
                </td>
                <td className="px-4 py-3 text-ink-secondary whitespace-nowrap">
                  {formatStayRange(String(b.checkIn), String(b.checkOut))}
                  <span className="block text-[11px] text-ink-muted">
                    {b.nights} night{b.nights === 1 ? '' : 's'}
                  </span>
                </td>
                <td className="px-4 py-3 text-ink-secondary tabular-nums">
                  {b.adults + b.children}
                </td>
                <td className="px-4 py-3 text-ink-secondary tabular-nums whitespace-nowrap">
                  {formatMoney(b.totalMinor, b.currency)}
                </td>
                <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                  {b.paidMinor > 0 ? (
                    <span className="text-emerald-800">{formatMoney(b.paidMinor, b.currency)}</span>
                  ) : (
                    <span className="text-ink-muted">—</span>
                  )}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className={`inline-block rounded-pill border px-2.5 py-1 text-[11px] font-semibold ${TONE[b.status] ?? 'border-hairline text-ink-secondary'}`}>
                    {BOOKING_STATUS_LABELS[b.status] ?? b.status}
                  </span>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-ink-muted">
                  {status ? 'Nothing with that status.' : 'No bookings yet.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

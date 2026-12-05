import Link from 'next/link';
import { notFound } from 'next/navigation';
import { desc, eq, sql } from 'drizzle-orm';

import { getDb } from '@/db';
import { auditLog } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

interface Props {
  searchParams: Promise<{ entity?: string; page?: string }>;
}

const PER_PAGE = 50;

/** Reads as a sentence rather than a key, so the log is usable by non-developers. */
const ACTION_LABELS: Record<string, string> = {
  'settings.update': 'changed settings',
  'user.create': 'created a user',
  'user.update': 'changed a user',
  'user.disable': 'disabled a user',
  'content.create': 'created content',
  'content.update': 'edited content',
  'content.delete': 'deleted content',
  'content.publish': 'published content',
  'content.unpublish': 'unpublished content',
  'content.lock': 'locked content against reseeding',
  'booking.confirmed': 'confirmed a booking',
  'booking.cancelled': 'cancelled a booking',
  'booking.completed': 'completed a booking',
  'booking.declined': 'declined a booking',
  'booking.no_show': 'marked a no-show',
  'refund.issue': 'issued a refund',
};

/** Money and switches read badly as raw JSON, but a diff of the keys reads fine. */
function diffKeys(before: unknown, after: unknown): string[] {
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  if (typeof b !== 'object' || typeof a !== 'object') return [];
  return [...new Set([...Object.keys(b), ...Object.keys(a)])];
}

function show(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'on' : 'off';
  if (Array.isArray(v)) return v.length ? v.join(', ') : 'none';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/**
 * The audit trail.
 *
 * Every sensitive mutation has been writing here since the portal was built;
 * until now there was no way to read it, which makes an audit log worth very
 * little. It is append-only and has no delete action by design — a log staff
 * can edit is not evidence of anything.
 */
export default async function AuditPage({ searchParams }: Props) {
  const user = await requireUser();
  if (!can(user.role, 'audit.view')) notFound();

  const { entity, page } = await searchParams;
  const pageNum = Math.max(1, Number(page ?? '1') || 1);
  const db = await getDb();

  const base = db.select().from(auditLog).$dynamic();
  const rows = await (entity ? base.where(eq(auditLog.entity, entity)) : base)
    .orderBy(desc(auditLog.createdAt))
    .limit(PER_PAGE + 1)
    .offset((pageNum - 1) * PER_PAGE);

  const hasMore = rows.length > PER_PAGE;
  const visible = rows.slice(0, PER_PAGE);

  const entities = await db
    .select({ entity: auditLog.entity, n: sql<number>`count(*)::int` })
    .from(auditLog)
    .groupBy(auditLog.entity)
    .orderBy(desc(sql`count(*)`));

  const qs = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { entity, page: String(pageNum), ...over };
    for (const [k, v] of Object.entries(merged)) if (v && v !== '1') p.set(k, v);
    const str = p.toString();
    return str ? `/admin/audit?${str}` : '/admin/audit';
  };

  return (
    <div>
      <h1 className="font-serif text-2xl text-ink-primary">Audit trail</h1>
      <p className="mt-2 text-sm text-ink-secondary max-w-2xl">
        Who changed what, and when. Append-only — entries cannot be edited or removed from the
        portal, which is the only reason the log is worth keeping.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          href="/admin/audit"
          className={`rounded-pill border px-3.5 py-1.5 text-xs font-semibold ${
            !entity
              ? 'bg-brand-bronze-ink text-ink-on-scrim border-brand-bronze-ink'
              : 'border-hairline text-ink-secondary hover:border-brand-antique'
          }`}
        >
          Everything
        </Link>
        {entities.map((e) => (
          <Link
            key={e.entity}
            href={`/admin/audit?entity=${encodeURIComponent(e.entity)}`}
            className={`rounded-pill border px-3.5 py-1.5 text-xs font-semibold ${
              entity === e.entity
                ? 'bg-brand-bronze-ink text-ink-on-scrim border-brand-bronze-ink'
                : 'border-hairline text-ink-secondary hover:border-brand-antique'
            }`}
          >
            {e.entity} <span className="opacity-60 tabular-nums">{e.n}</span>
          </Link>
        ))}
      </div>

      <ol className="mt-6 space-y-3">
        {visible.map((r) => {
          const keys = diffKeys(r.before, r.after);
          const b = (r.before ?? {}) as Record<string, unknown>;
          const a = (r.after ?? {}) as Record<string, unknown>;
          return (
            <li key={r.id} className="rounded-md border border-hairline bg-surface-raised p-4">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-[13px] font-semibold text-ink-primary">
                  {r.actorEmail ?? 'system'}
                </span>
                <span className="text-[13px] text-ink-secondary">
                  {ACTION_LABELS[r.action] ?? r.action}
                </span>
                {r.entityId && (
                  <code className="rounded-md bg-surface-sunken px-1.5 py-0.5 text-[11px] text-ink-muted">
                    {r.entityId}
                  </code>
                )}
                <time
                  dateTime={r.createdAt ? new Date(r.createdAt).toISOString() : undefined}
                  className="ml-auto text-[11px] text-ink-muted tabular-nums"
                >
                  {r.createdAt
                    ? new Date(r.createdAt).toLocaleString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—'}
                </time>
              </div>

              {keys.length > 0 && (
                <dl className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[11px]">
                  {keys.map((k) => (
                    <div key={k} className="flex flex-wrap gap-x-2">
                      <dt className="text-ink-muted">{k}</dt>
                      <dd className="text-ink-secondary">
                        <span className="line-through opacity-60">{show(b[k])}</span>
                        <span aria-hidden="true" className="mx-1.5">&rarr;</span>
                        <span className="font-semibold text-ink-primary">{show(a[k])}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {r.reason && (
                <p className="mt-3 text-[11px] text-ink-secondary">
                  <span className="text-ink-muted">Reason:</span> {r.reason}
                </p>
              )}

              {r.ip && <p className="mt-1.5 text-[10px] text-ink-muted tabular-nums">from {r.ip}</p>}
            </li>
          );
        })}
      </ol>

      {visible.length === 0 && (
        <p className="mt-8 rounded-md border border-hairline bg-surface-raised px-4 py-10 text-center text-sm text-ink-muted">
          {entity ? `Nothing recorded against ${entity}.` : 'Nothing recorded yet.'}
        </p>
      )}

      {(pageNum > 1 || hasMore) && (
        <div className="mt-6 flex items-center justify-between text-[13px]">
          {pageNum > 1 ? (
            <Link href={qs({ page: String(pageNum - 1) })} className="text-brand-bronze-ink hover:underline">
              &larr; Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-ink-muted tabular-nums">Page {pageNum}</span>
          {hasMore ? (
            <Link href={qs({ page: String(pageNum + 1) })} className="text-brand-bronze-ink hover:underline">
              Older &rarr;
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}

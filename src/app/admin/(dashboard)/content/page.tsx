import Link from 'next/link';
import { sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { COLLECTIONS } from '@/lib/collections';

export const dynamic = 'force-dynamic';

/** Everything the property team can edit, with how much of it there is. */
export default async function ContentIndex() {
  const user = await requireUser();
  const db = await getDb();

  const visible = COLLECTIONS.filter((c) => can(user.role, c.view));

  const counts = await Promise.all(
    visible.map(async (c) => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(c.table as any);
        return Number(row?.n ?? 0);
      } catch {
        return 0;
      }
    }),
  );

  return (
    <div>
      <h1 className="font-serif text-2xl text-ink-primary">Content</h1>
      <p className="mt-2 text-sm text-ink-secondary max-w-2xl">
        Everything on the public site that you can change without a developer. Edits go live
        immediately.
      </p>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visible.map((c, i) => (
          <Link
            key={c.key}
            href={`/admin/content/${c.key}`}
            className="rounded-md border border-hairline bg-surface-raised p-5 hover:border-brand-antique transition-colors"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-serif text-lg text-ink-primary">{c.label}</h2>
              <span className="text-xs text-ink-muted tabular-nums">{counts[i]}</span>
            </div>
            <p className="mt-2 text-xs text-ink-secondary leading-relaxed">{c.description}</p>
            {!can(user.role, c.edit) && (
              <p className="mt-3 text-[11px] text-ink-muted">View only for your role.</p>
            )}
          </Link>
        ))}
      </div>

      {visible.length === 0 && (
        <p className="mt-8 text-sm text-ink-muted">
          Your role does not include content permissions.
        </p>
      )}
    </div>
  );
}

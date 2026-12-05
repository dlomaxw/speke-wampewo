import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc } from 'drizzle-orm';
import { getDb } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { getCollection } from '@/lib/collections';
import { deleteRecord, togglePublished } from '../actions';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ collection: string }>;
  searchParams: Promise<{ saved?: string; deleted?: string }>;
}

function cell(value: unknown, type: string) {
  if (value === null || value === undefined || value === '') return '—';
  if (type === 'boolean') return value ? 'Yes' : 'No';
  if (type === 'money') return `USD ${(Number(value) / 100).toFixed(0)}`;
  const s = String(value);
  return s.length > 60 ? `${s.slice(0, 60)}…` : s;
}

export default async function CollectionList({ params, searchParams }: Props) {
  const { collection: key } = await params;
  const { saved, deleted } = await searchParams;

  const collection = getCollection(key);
  if (!collection) notFound();

  const user = await requireUser();
  if (!can(user.role, collection.view)) notFound();
  const editable = can(user.role, collection.edit);

  const db = await getDb();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = collection.table as any;
  const rows = await db.select().from(table).orderBy(asc(table[collection.orderBy] ?? table.id));

  const columns = collection.fields.filter((f) => f.column);
  const hasPublished = collection.fields.some((f) => f.name === 'published');

  return (
    <div>
      <nav className="text-xs text-ink-muted">
        <Link href="/admin/content" className="hover:text-brand-bronze-ink">Content</Link>
        <span className="mx-2">/</span>
        <span>{collection.label}</span>
      </nav>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl text-ink-primary">{collection.label}</h1>
          <p className="mt-2 text-sm text-ink-secondary max-w-2xl">{collection.description}</p>
        </div>
        {editable && (
          <Link
            href={`/admin/content/${key}/new`}
            className="rounded-md bg-brand-bronze-ink px-4 py-2.5 text-xs font-semibold text-ink-on-scrim hover:opacity-90"
          >
            New {collection.singular}
          </Link>
        )}
      </div>

      {saved && (
        <p className="mt-4 rounded-md border border-hairline bg-surface-raised px-4 py-3 text-xs text-ink-secondary">
          Saved. The change is live on the site.
        </p>
      )}
      {deleted && (
        <p className="mt-4 rounded-md border border-hairline bg-surface-raised px-4 py-3 text-xs text-ink-secondary">
          Deleted.
        </p>
      )}

      <div className="mt-6 overflow-x-auto rounded-md border border-hairline">
        <table className="w-full text-sm">
          <thead className="bg-surface-raised border-b border-hairline">
            <tr>
              {columns.map((c) => (
                <th key={c.name} className="px-4 py-3 text-left text-[11px] uppercase tracking-wider font-semibold text-ink-muted whitespace-nowrap">
                  {c.label}
                </th>
              ))}
              <th className="px-4 py-3 text-right text-[11px] uppercase tracking-wider font-semibold text-ink-muted">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row: Record<string, unknown>) => (
              <tr key={String(row.id)} className="border-b border-hairline last:border-0">
                {columns.map((c) => (
                  <td key={c.name} className="px-4 py-3 text-ink-secondary align-top">
                    {c.type === 'image' && row[c.name] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={String(row[c.name])} alt="" className="h-10 w-16 object-cover rounded" />
                    ) : (
                      cell(row[c.name], c.type)
                    )}
                  </td>
                ))}
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {editable ? (
                    <div className="inline-flex items-center gap-3">
                      {hasPublished && (
                        <form
                          action={async () => {
                            'use server';
                            await togglePublished(key, String(row.id), !row.published);
                          }}
                        >
                          <button type="submit" className="text-xs text-ink-muted hover:text-brand-bronze-ink">
                            {row.published ? 'Unpublish' : 'Publish'}
                          </button>
                        </form>
                      )}
                      <Link
                        href={`/admin/content/${key}/${row.id}`}
                        className="text-xs font-semibold text-brand-bronze-ink hover:underline"
                      >
                        Edit
                      </Link>
                      {collection.canDelete && (
                        <form
                          action={async (formData: FormData) => {
                            'use server';
                            await deleteRecord(key, String(row.id), String(formData.get('reason') ?? ''));
                          }}
                        >
                          <input type="hidden" name="reason" value="Deleted from the content list" />
                          <button type="submit" className="text-xs text-ink-muted hover:text-red-700">
                            Delete
                          </button>
                        </form>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-ink-muted">View only</span>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="px-4 py-8 text-center text-sm text-ink-muted">
                  Nothing here yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

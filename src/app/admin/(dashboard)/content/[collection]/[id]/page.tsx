import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { mediaAssets } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { getCollection, type Field } from '@/lib/collections';
import { saveRecord } from '../../actions';
import { isConfigured, unavailableReason } from '@/lib/storage';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ collection: string; id: string }>;
  searchParams: Promise<{ error?: string }>;
}

const INPUT =
  'w-full rounded-md border border-hairline bg-surface-page px-3 py-2.5 text-sm text-ink-primary focus:outline-none focus:border-brand-antique';

function FieldInput({
  field, value, mediaOptions, canUpload, uploadNote,
}: {
  field: Field;
  value: unknown;
  mediaOptions: { url: string; label: string }[];
  canUpload: boolean;
  uploadNote: string | null;
}) {
  const v = value === null || value === undefined ? '' : String(value);

  switch (field.type) {
    case 'boolean':
      return (
        <label className="inline-flex items-center gap-2.5">
          <input type="checkbox" name={field.name} defaultChecked={Boolean(value)} className="h-4 w-4" />
          <span className="text-sm text-ink-secondary">Yes</span>
        </label>
      );

    case 'textarea':
      return <textarea name={field.name} defaultValue={v} rows={4} className={INPUT} />;

    case 'richtext':
      return <textarea name={field.name} defaultValue={v} rows={10} className={INPUT} />;

    case 'select':
      return (
        <select name={field.name} defaultValue={v} className={INPUT}>
          <option value="">—</option>
          {field.options?.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      );

    case 'date':
      return <input type="date" name={field.name} defaultValue={v ? v.slice(0, 10) : ''} className={INPUT} />;

    case 'number':
    case 'money':
      return <input type="number" name={field.name} defaultValue={v} className={INPUT} />;

    case 'image':
      return (
        <div className="space-y-3">
          {v && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={v} alt="" className="h-32 w-auto rounded-md border border-hairline object-cover" />
          )}
          <input
            type="text"
            name={field.name}
            defaultValue={v}
            placeholder="/media/offers/example.jpg"
            className={INPUT}
            list={`media-${field.name}`}
          />
          <datalist id={`media-${field.name}`}>
            {mediaOptions.map((m) => (
              <option key={m.url} value={m.url}>{m.label}</option>
            ))}
          </datalist>
          <p className="text-[11px] text-ink-muted">
            Choose from the {mediaOptions.length} images already on the site, or paste a path.
          </p>

          <div className="rounded-md border border-dashed border-hairline p-3">
            <label
              htmlFor={`${field.name}__file`}
              className="block text-[11px] font-semibold uppercase tracking-wider text-ink-secondary mb-2"
            >
              Or upload a new image
            </label>
            <input
              id={`${field.name}__file`}
              type="file"
              name={`${field.name}__file`}
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              disabled={!canUpload}
              className="block w-full text-xs text-ink-secondary file:mr-3 file:rounded-md file:border-0 file:bg-brand-bronze-ink file:px-3 file:py-2 file:text-xs file:font-semibold file:text-ink-on-scrim disabled:opacity-50"
            />
            <p className="mt-2 text-[11px] text-ink-muted">
              {canUpload
                ? 'JPG, PNG, WebP, AVIF or GIF, up to 12MB. An upload replaces whatever is above.'
                : uploadNote}
            </p>
          </div>
        </div>
      );

    default:
      return <input type="text" name={field.name} defaultValue={v} className={INPUT} />;
  }
}

export default async function EditRecord({ params, searchParams }: Props) {
  const { collection: key, id } = await params;
  const { error } = await searchParams;

  const collection = getCollection(key);
  if (!collection) notFound();

  const user = await requireUser();
  if (!can(user.role, collection.edit)) notFound();

  const isNew = id === 'new';
  const db = await getDb();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = collection.table as any;

  let record: Record<string, unknown> = {};
  if (!isNew) {
    const [found] = await db.select().from(table).where(eq(table.id, id)).limit(1);
    if (!found) notFound();
    record = found;
  }

  const canUpload = isConfigured();
  const uploadNote = unavailableReason();

  const media = await db.select().from(mediaAssets).limit(400);
  const mediaOptions = media
    .map((m) => ({ url: m.url, label: `${m.filename}${m.category ? ` — ${m.category}` : ''}` }))
    .sort((a, b) => a.label.localeCompare(b.label));

  async function save(formData: FormData) {
    'use server';
    await saveRecord(key, isNew ? null : id, formData);
  }

  return (
    <div className="max-w-3xl">
      <nav className="text-xs text-ink-muted">
        <Link href="/admin/content" className="hover:text-brand-bronze-ink">Content</Link>
        <span className="mx-2">/</span>
        <Link href={`/admin/content/${key}`} className="hover:text-brand-bronze-ink">{collection.label}</Link>
        <span className="mx-2">/</span>
        <span>{isNew ? 'New' : 'Edit'}</span>
      </nav>

      <h1 className="mt-3 font-serif text-2xl text-ink-primary">
        {isNew ? `New ${collection.singular}` : `Edit ${collection.singular}`}
      </h1>

      {error && (
        <p className="mt-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <form action={save} encType="multipart/form-data" className="mt-6 space-y-6">
        {collection.fields.map((field) => (
          <div key={field.name}>
            <label htmlFor={field.name} className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary mb-2">
              {field.label}
              {field.required && <span className="text-red-700 ml-1">*</span>}
            </label>
            <FieldInput
              field={field}
              value={record[field.name]}
              mediaOptions={mediaOptions}
              canUpload={canUpload}
              uploadNote={uploadNote}
            />
            {field.help && <p className="mt-1.5 text-[11px] text-ink-muted">{field.help}</p>}
          </div>
        ))}

        <div className="flex items-center gap-3 pt-4 border-t border-hairline">
          <button
            type="submit"
            className="rounded-md bg-brand-bronze-ink px-5 py-2.5 text-xs font-semibold text-ink-on-scrim hover:opacity-90"
          >
            {isNew ? `Create ${collection.singular}` : 'Save changes'}
          </button>
          <Link href={`/admin/content/${key}`} className="text-xs text-ink-muted hover:text-brand-bronze-ink">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { settings } from '@/db/schema';
import { audit, requirePermission } from '@/lib/auth';
import { getCollection, type Field } from '@/lib/collections';
import { newId } from '@/lib/ids';

/**
 * Create, update and delete for every content collection.
 *
 * One set of actions for all of them: the collection config says which table,
 * which fields and which permission, so a new collection needs no new code
 * here. Every write checks the permission server-side and writes an audit
 * entry — the dashboard hiding a button is a convenience, this is the control.
 */

/** Coerces one submitted form value to what the column expects. */
function coerce(field: Field, raw: FormDataEntryValue | null): unknown {
  if (field.type === 'boolean') return raw === 'on' || raw === 'true';
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (value === '') return field.required ? '' : null;

  switch (field.type) {
    case 'number':
    case 'money': {
      const n = Number(value);
      return Number.isFinite(n) ? Math.round(n) : null;
    }
    case 'slug':
      return value.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    default:
      return value;
  }
}

/**
 * Records that a person has edited content.
 *
 * The deploy step re-seeds when the repository's content version is newer than
 * the database's, which is how corrections reach production. Once a human has
 * edited anything, that would overwrite their work, so the first save here
 * locks it off permanently.
 */
async function lockContent() {
  const db = await getDb();
  const [row] = await db.select().from(settings).where(eq(settings.key, 'content_locked')).limit(1);
  if (row) return;
  await db.insert(settings).values({
    key: 'content_locked',
    value: { lockedAt: new Date().toISOString() } as never,
    description: 'Set on the first dashboard content edit. Stops deploys re-seeding over staff changes.',
    updatedBy: 'dashboard',
  });
}

function validate(fields: Field[], form: FormData) {
  const errors: string[] = [];
  const values: Record<string, unknown> = {};
  for (const field of fields) {
    const value = coerce(field, form.get(field.name));
    if (field.required && (value === null || value === '')) {
      errors.push(`${field.label} is required.`);
    }
    values[field.name] = value;
  }
  return { errors, values };
}

export async function saveRecord(collectionKey: string, id: string | null, form: FormData) {
  const collection = getCollection(collectionKey);
  if (!collection) throw new Error(`No collection named ${collectionKey}`);

  const user = await requirePermission(collection.edit);
  const { errors, values } = validate(collection.fields, form);

  if (errors.length > 0) {
    const q = new URLSearchParams({ error: errors.join(' ') });
    redirect(`/admin/content/${collectionKey}/${id ?? 'new'}?${q}`);
  }

  const db = await getDb();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = collection.table as any;

  if (id) {
    const [before] = await db.select().from(table).where(eq(table.id, id)).limit(1);
    if (!before) throw new Error('That record no longer exists.');
    const next = { ...values };
    if ('updatedAt' in table) next.updatedAt = new Date();
    await db.update(table).set(next).where(eq(table.id, id));
    await audit({
      actor: user, action: `${collectionKey}.update`, entity: collectionKey,
      entityId: id, before, after: next,
    });
  } else {
    const newRecordId = newId(collection.idPrefix);
    await db.insert(table).values({ ...values, id: newRecordId });
    await audit({
      actor: user, action: `${collectionKey}.create`, entity: collectionKey,
      entityId: newRecordId, after: values,
    });
  }

  await lockContent();
  revalidatePath('/', 'layout');
  redirect(`/admin/content/${collectionKey}?saved=1`);
}

export async function deleteRecord(collectionKey: string, id: string, reason: string) {
  const collection = getCollection(collectionKey);
  if (!collection) throw new Error(`No collection named ${collectionKey}`);
  if (!collection.canDelete) {
    throw new Error(`${collection.label} cannot be deleted, only unpublished.`);
  }

  const user = await requirePermission(collection.edit);
  const db = await getDb();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = collection.table as any;

  const [before] = await db.select().from(table).where(eq(table.id, id)).limit(1);
  if (!before) redirect(`/admin/content/${collectionKey}`);

  await db.delete(table).where(eq(table.id, id));
  await audit({
    actor: user, action: `${collectionKey}.delete`, entity: collectionKey,
    entityId: id, before, reason: reason || 'No reason given',
  });

  await lockContent();
  revalidatePath('/', 'layout');
  redirect(`/admin/content/${collectionKey}?deleted=1`);
}

/** Publish and unpublish from the list, without opening the record. */
export async function togglePublished(collectionKey: string, id: string, next: boolean) {
  const collection = getCollection(collectionKey);
  if (!collection) throw new Error(`No collection named ${collectionKey}`);
  const user = await requirePermission(collection.edit);

  const db = await getDb();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = collection.table as any;
  await db.update(table).set({ published: next }).where(eq(table.id, id));

  await audit({
    actor: user, action: `${collectionKey}.${next ? 'publish' : 'unpublish'}`,
    entity: collectionKey, entityId: id,
  });

  await lockContent();
  revalidatePath('/', 'layout');
  redirect(`/admin/content/${collectionKey}`);
}

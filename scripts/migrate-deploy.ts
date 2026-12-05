/**
 * Applies migrations during the deploy build.
 *
 * The Neon integration injects DATABASE_URL into Vercel's build and runtime
 * environments, but not into the CLI or the REST API — `vercel env pull`
 * returns an empty value for it. So the only place that can reach the
 * production database is a process running inside Vercel, which is what this
 * is.
 *
 * Idempotent: drizzle records which migrations have run and skips them.
 *
 * It then seeds when the database is empty, and re-seeds when the content in
 * the repository is newer than what the database holds — compared through
 * CONTENT_VERSION. Without that second case a content correction could never
 * reach a database that had already been populated.
 *
 * The first content edit made in the dashboard sets `content_locked`, after
 * which this never re-seeds again: from that point the database is
 * authoritative and a deploy must not overwrite what staff have written.
 *
 * Without DATABASE_URL it does nothing and exits cleanly, so a local build or
 * a CI run with no database still works.
 */
import { CONTENT_VERSION } from './seed-content';

const url =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  '';

async function main() {
  if (!url) {
    console.log('[migrate-deploy] No DATABASE_URL; skipping migrations.');
    return;
  }

  // Pooled connections can reject the advisory locks drizzle takes while
  // migrating, so prefer the direct one where the provider gives us both.
  const direct = process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING || url;

  const { drizzle } = await import('drizzle-orm/postgres-js');
  const { migrate } = await import('drizzle-orm/postgres-js/migrator');
  const postgres = (await import('postgres')).default;

  const host = (() => {
    try { return new URL(direct).host; } catch { return 'unknown host'; }
  })();
  console.log(`[migrate-deploy] Migrating ${host}`);

  const client = postgres(direct, { max: 1, ssl: 'require', connect_timeout: 30 });
  let empty = false;
  let stale = false;
  try {
    await migrate(drizzle(client), { migrationsFolder: './drizzle' });
    console.log('[migrate-deploy] Migrations applied.');

    const [{ count }] = await client`select count(*)::int as count from room_types`;
    empty = Number(count) === 0;
    console.log(`[migrate-deploy] room_types holds ${count} row(s).`);

    // A content correction has to be able to reach a database that is already
    // populated, or a fix like "the apartments have no dishwasher" never
    // leaves the repository.
    if (!empty) {
      // Once a person has edited content in the dashboard, the database is
      // authoritative and re-seeding would overwrite their work.
      const locked = await client`select 1 from settings where key = 'content_locked'`;
      if (locked.length > 0) {
        console.log('[migrate-deploy] Content edited in the dashboard; never re-seeding.');
        return;
      }

      const rows = await client`select value from settings where key = 'content_version'`;
      const stored = rows[0]?.value ?? null;
      if (stored !== CONTENT_VERSION) {
        console.log(`[migrate-deploy] Content version ${stored ?? 'unset'} -> ${CONTENT_VERSION}.`);
        stale = true;
      } else {
        console.log(`[migrate-deploy] Content version ${stored} is current.`);
      }
    }
  } finally {
    await client.end({ timeout: 5 });
  }

  if (!empty && !stale) {
    console.log('[migrate-deploy] Database populated and current; not seeding.');
    return;
  }

  // Seeded in a child process because the seed script ends with process.exit,
  // which would otherwise take the build down with it.
  console.log(empty
    ? '[migrate-deploy] Empty database — seeding.'
    : '[migrate-deploy] Content changed — re-seeding.');
  const { spawnSync } = await import('node:child_process');
  const res = spawnSync(
    process.execPath,
    ['node_modules/tsx/dist/cli.mjs', 'scripts/seed.ts'],
    { stdio: 'inherit', env: { ...process.env, DATABASE_URL: direct } },
  );
  if (res.status !== 0) throw new Error(`Seed exited with code ${res.status}`);
}

main().catch((err) => {
  console.error('[migrate-deploy] Failed:', err instanceof Error ? err.message : err);
  // Fail the build rather than deploy a runtime that cannot serve a page.
  process.exit(1);
});

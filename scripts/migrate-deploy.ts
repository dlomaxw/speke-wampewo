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
 * It then seeds, but ONLY when the database is still empty. The seed upserts
 * content rows, so running it on every deploy would quietly revert whatever
 * staff had edited in the dashboard since the last one. Gating on an empty
 * room_types table means it populates a new database once and never touches a
 * working one again.
 *
 * Without DATABASE_URL it does nothing and exits cleanly, so a local build or
 * a CI run with no database still works.
 */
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
  try {
    await migrate(drizzle(client), { migrationsFolder: './drizzle' });
    console.log('[migrate-deploy] Migrations applied.');

    const [{ count }] = await client`select count(*)::int as count from room_types`;
    empty = Number(count) === 0;
    console.log(`[migrate-deploy] room_types holds ${count} row(s).`);
  } finally {
    await client.end({ timeout: 5 });
  }

  if (!empty) {
    console.log('[migrate-deploy] Database already populated; not seeding.');
    return;
  }

  // Seeded in a child process because the seed script ends with process.exit,
  // which would otherwise take the build down with it.
  console.log('[migrate-deploy] Empty database — seeding once.');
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

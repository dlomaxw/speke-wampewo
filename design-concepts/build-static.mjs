/**
 * Builds the design concepts into public/concepts/ as standalone pages.
 *
 * Why this exists: the concept files are authored as Artifact fragments — no
 * doctype, no head, no body, because the Artifact platform supplies those at
 * publish time. Served as plain files they render as an empty page. This wraps
 * each one in a complete document so it can be hosted anywhere, which is what
 * lets the owner open a normal public link instead of a Claude artifact they
 * would have to be granted access to.
 *
 * Two rewrites happen on the way out, and only on the way out — the source
 * files stay exactly as the Artifact publisher needs them:
 *
 *   1. The hero film points at /media/video/, which the site already ships, so
 *      a 5MB video is not committed twice.
 *   2. The chooser's two buttons point at their sibling pages rather than at
 *      the private artifact URLs.
 *
 *   node design-concepts/build-static.mjs
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const HERE = import.meta.dirname;
const OUT = resolve(HERE, '..', 'public', 'concepts');

/** Mirrors the wrapper the Artifact platform applies at publish time. */
function wrap(fragment, title) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="robots" content="noindex, nofollow">
<meta name="description" content="Homepage design concept for Speke Apartments Wampewo. For review; not published.">
<style>
  :root { color-scheme: light; padding-top: env(safe-area-inset-top, 0px); padding-bottom: env(safe-area-inset-bottom, 0px); }
  body { margin: 0; font: 14px system-ui, sans-serif; background: #fafaf9; }
  img { max-width: 100%; }
  [hidden] { display: none !important; }
</style>
</head>
<body>
${fragment}
</body>
</html>
`;
}

const PAGES = [
  { src: 'choose-a-direction.html', out: 'index.html' },
  { src: 'design-a-wampewo-avenue.html', out: 'design-a.html' },
  { src: 'design-b-hilltop.html', out: 'design-b.html' },
];

mkdirSync(join(OUT, 'assets'), { recursive: true });

// Images only. The film and its poster are served from the site's own
// /media/video/, which is already in the repository.
let copied = 0;
for (const file of readdirSync(join(HERE, 'assets'))) {
  if (/\.(mp4|json)$/i.test(file)) continue;
  if (file === 'hero-poster.jpg') continue;
  copyFileSync(join(HERE, 'assets', file), join(OUT, 'assets', file));
  copied += 1;
}

for (const page of PAGES) {
  let html = readFileSync(join(HERE, page.src), 'utf8');

  // Title: lift the fragment's own <title> so the tab reads correctly, then
  // drop the tag, because the wrapper supplies the real one.
  const title = (html.match(/<title>([^<]*)<\/title>/) ?? [, 'Speke Apartments Wampewo'])[1];
  html = html.replace(/<title>[^<]*<\/title>\s*/, '');
  html = html.replace(/<meta name="claude:viewport-fit-sides"[^>]*>\s*/, '');

  // Share the film the site already ships rather than committing it twice.
  html = html.split('assets/hero.mp4').join('/media/video/wampewo-hero-720.mp4');
  html = html.split('assets/hero-poster.jpg').join('/media/video/wampewo-hero-poster.jpg');

  // Absolute paths, not relative.
  //
  // Vercel serves index.html at /concepts, with no trailing slash, so a
  // relative "assets/x.jpg" resolves against /  and 404s. Rooting every path
  // at /concepts/ makes it correct whichever URL shape the host serves.
  html = html.split('src="assets/').join('src="/concepts/assets/');
  html = html.split("src='assets/").join("src='/concepts/assets/");
  html = html.split('href="assets/').join('href="/concepts/assets/');

  // The chooser's buttons should move between these pages, not to the
  // private artifacts.
  html = html.split('https://claude.ai/artifact/2DFbLq4pw84X37NPMTRCEu').join('/concepts/design-a.html');
  html = html.split('https://claude.ai/artifact/AuJWdMB1yYNP5kgukxrR5g').join('/concepts/design-b.html');

  writeFileSync(join(OUT, page.out), wrap(html, `${title} — Speke Apartments Wampewo`));
  console.log(`  public/concepts/${page.out}  (${title})`);
}

console.log(`\n${PAGES.length} pages, ${copied} images -> public/concepts/`);

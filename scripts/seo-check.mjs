#!/usr/bin/env node
// Checks the built pages (run after npm run build): every URL in sitemap.xml has its own HTML file
// with a unique title and description of sensible length, a canonical URL pointing at itself,
// one h1, valid JSON-LD, and only internal links that exist. Prints a few pages for review.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const SITE = 'https://gtamusic.fun';
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f === 'index.html') files.push(p); } };
walk('dist');
const urlOf = (f) => `/${path.relative('dist', path.dirname(f)).split(path.sep).join('/')}/`.replace('//', '/');

let failed = 0;
const fail = (msg) => { failed++; console.log(`FAIL  ${msg}`); };
const rows = [];
const known = new Set(files.map(urlOf));
for (const f of files) {
  const url = urlOf(f);
  const h = readFileSync(f, 'utf8');
  const get = (re) => re.exec(h)?.[1];
  // Lengths count the text search results show, so entities like &amp; count as one character.
  const text = (s) => s?.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const r = { url, title: text(get(/<title>([^<]*)<\/title>/)), desc: text(get(/<meta name="description" content="([^"]*)"/)), canon: get(/<link rel="canonical" href="([^"]*)"/) };
  rows.push(r);
  if (!r.title || r.title.length > 60) fail(`${url} title ${r.title?.length}: ${r.title}`);
  if (!r.desc || r.desc.length < 140 || r.desc.length > 160) fail(`${url} description ${r.desc?.length}: ${r.desc}`);
  if (r.canon !== `${SITE}${url}`) fail(`${url} canonical ${r.canon}`);
  const h1 = h.match(/<h1[\s>]/g)?.length ?? 0;
  if (h1 !== 1) fail(`${url} has ${h1} h1`);
  try { JSON.parse(get(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) ?? ''); } catch { fail(`${url} JSON-LD does not parse`); }
  for (const m of h.matchAll(/href="(\/[^"#?]*)"/g)) {
    const href = m[1];
    if (/\.(ico|png|webp|webmanifest|md|css|js|woff2)$/.test(href)) continue;
    if (!known.has(href)) fail(`${url} links to missing ${href}`);
  }
}
const dup = (k) => { const m = new Map(); for (const r of rows) m.set(r[k], [...(m.get(r[k]) ?? []), r.url]); return [...m].filter(([, v]) => v.length > 1); };
for (const [v, urls] of dup('title')) fail(`duplicate title "${v}": ${urls.join(' ')}`);
for (const [v, urls] of dup('desc')) fail(`duplicate description "${v}": ${urls.join(' ')}`);
const sm = readFileSync('dist/sitemap.xml', 'utf8');
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].slice(SITE.length));
for (const l of locs) if (!known.has(l)) fail(`sitemap lists ${l}, which has no page`);
if (locs.length !== known.size) fail(`sitemap has ${locs.length} URLs, the build has ${known.size} pages`);
if (!existsSync('dist/404.html')) fail('no 404.html');
for (const u of ['/', '/gta-6-radio-stations/', '/gta-san-andreas-radio-stations/wctr/', '/gta-2-radio-stations/krez/', '/gta-4-radio-stations/radio-broker/']) {
  const r = rows.find((x) => x.url === u);
  if (r) console.log(`\n${u}\n  ${r.title}\n  ${r.desc}`);
}
console.log(`\n${rows.length} pages, ${locs.length} in sitemap; ${failed ? `${failed} problems` : 'no problems'}`);
process.exitCode = failed ? 1 : 0;

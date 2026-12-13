// Which URLs changed in this deploy, for the IndexNow ping that netlify/functions/deploy-succeeded.js
// sends once Netlify has published it.
//
// Why at build time: while a production build runs, https://nuevaliving.com/sitemap.xml is still
// the previous deploy's. Its <lastmod> values (stable across builds, see content/sitemap-lastmod.json)
// compared with the new dist/sitemap.xml give the pages that are new, changed or gone. After the
// deploy that old sitemap no longer exists, so the event function could not work it out itself, and
// the site's functions carry no storage to remember it in.
//
// The list is written to netlify/functions/data/indexnow-changed.json, which Netlify bundles into the
// function after the build command. Only a Netlify production build writes it; a local build and a
// preview leave the committed empty list alone, so the repo stays clean and nothing local reaches the
// network. Every failure writes an empty list: a missed ping costs nothing, a failed deploy does.
import fs from 'node:fs';
import path from 'node:path';

const HOST = 'https://nuevaliving.com';
const MAX_URLS = 10000; // IndexNow's limit per request

function lastmods(xml) {
  const map = new Map();
  for (const match of xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*(?:<lastmod>([^<]*)<\/lastmod>)?/g)) {
    map.set(match[1].trim(), (match[2] || '').trim());
  }
  return map;
}

export function changedUrls(previousXml, nextXml) {
  const before = lastmods(previousXml);
  const after = lastmods(nextXml);
  if (!before.size || !after.size) return [];
  const urls = [];
  for (const [loc, lastmod] of after) if (before.get(loc) !== lastmod) urls.push(loc);
  // Pages that left the sitemap now redirect or 404; IndexNow wants those too.
  for (const loc of before.keys()) if (!after.has(loc)) urls.push(loc);
  return urls.filter((url) => url.startsWith(`${HOST}/`) || url === HOST).slice(0, MAX_URLS);
}

export async function prepareIndexNow({ root, dist }) {
  if (process.env.NETLIFY !== 'true' || process.env.CONTEXT !== 'production') return;
  const out = path.join(root, 'netlify/functions/data/indexnow-changed.json');
  let urls = [];
  let note = '';
  try {
    const response = await fetch(`${HOST}/sitemap.xml?build=${Date.now()}`, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`live sitemap answered ${response.status}`);
    urls = changedUrls(await response.text(), fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8'));
  } catch (error) {
    note = String(error && error.message || error);
  }
  try {
    fs.writeFileSync(out, `${JSON.stringify({ commit: process.env.COMMIT_REF || '', urls }, null, 2)}\n`);
    console.log(`IndexNow: ${urls.length} changed URL(s) queued for after the deploy${note ? ` (${note})` : ''}.`);
  } catch (error) {
    console.log(`IndexNow: could not write the list (${error.message}); this deploy sends no ping.`);
  }
}

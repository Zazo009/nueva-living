// The day each project was first published, for the RealEstateListing's datePosted.
//
// The date is read once from git -- the commit that first added the project's record, followed
// through renames, so the seven projects renamed in October 2026 keep the day they first went up
// under their invented name -- and written to content/listing-dates.json, which the builder reads.
// It is not read from git at build time because Netlify may build from a shallow clone, where every
// file's first commit is the newest one and every listing would claim to have been posted today.
//
// Existing entries are never moved: a listing is posted once. Run it after importing a project
// (the audit names the slug that is missing):
//
//   node scripts/refresh_listing_dates.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const file = path.join(root, 'content/listing-dates.json');
const current = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const projectsDir = path.join(root, 'content/liora-projects');

const shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: root, encoding: 'utf8' }).trim();
if (shallow === 'true') {
  console.error('refresh_listing_dates: this clone is shallow, so git cannot say when a project was first added. Run it in a full clone.');
  process.exit(1);
}

// Nothing was public before the site first went live on Netlify ("Prepare Nueva Living Netlify
// launch", 13 July 2026); a record committed earlier was posted that day.
const SITE_LAUNCH = '2026-07-13';

const next = { ...current };
const added = [];
for (const entry of fs.readdirSync(projectsDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const record = path.join('content/liora-projects', entry.name, 'project.json');
  if (!fs.existsSync(path.join(root, record)) || next[entry.name]) continue;
  const dates = execFileSync('git', ['log', '--diff-filter=A', '--follow', '--format=%as', '--', record], { cwd: root, encoding: 'utf8' })
    .trim().split('\n').filter(Boolean);
  // Not committed yet: it is being published in the commit about to be made, today.
  const first = dates.length ? dates[dates.length - 1] : new Date().toISOString().slice(0, 10);
  next[entry.name] = first < SITE_LAUNCH ? SITE_LAUNCH : first;
  added.push(`${entry.name} ${next[entry.name]}`);
}

const sorted = Object.fromEntries(Object.keys(next).sort().map((slug) => [slug, next[slug]]));
fs.writeFileSync(file, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(added.length ? `listing dates added:\n  ${added.join('\n  ')}` : 'listing dates: nothing to add');

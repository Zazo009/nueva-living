// Project images that live in R2 instead of git.
//
// Why: the repository carries ~15,000 images and its history only ever grows (a
// re-cropped photo stays in git forever). That is what makes large pushes fail
// without --no-thin and what costs 3 GB on every clone and worktree. From December
// 2026 a NEW image file under assets/liora/projects/ is not committed: .gitignore
// ignores image files there, so git keeps tracking the ones it already has and
// refuses new ones. The new files go to the R2 bucket `nuevaliving` instead, and
// content/r2-images.json -- committed -- records each one's path, size and sha256.
//
// Nothing downstream changes. The build and every guard still read real files from
// disk, because `sync` puts them there first: it is the first step of the build
// chain, and on Netlify it downloads every manifest file from the live site (where
// the media worker answers those paths from R2) and checks its hash. Visitors get the
// same URLs, now answered by the worker from R2 instead of by Netlify.
//
//   node scripts/r2_images.mjs                 sync: fetch missing files, then check
//   node scripts/r2_images.mjs push            upload new images, record them, deploy the worker
//   node scripts/r2_images.mjs push --project=<slug>
//   node scripts/r2_images.mjs check           only the check, no network
//
// The order matters on publish: `push` before `git push`. Netlify's build fetches the
// files from the live site, so the worker has to serve them before the build runs.
// `sync` refuses (exit 1) when it finds an image on disk that git ignores and the
// manifest does not list: that file would exist locally and nowhere else, and the
// deploy would ship pages pointing at nothing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = path.join(ROOT, 'content', 'r2-images.json');
const WORKER = path.join(ROOT, 'infra', 'media-worker');
const PUBLISHED = path.join(WORKER, 'src', 'published.json');
const WRANGLER_TOML = path.join(WORKER, 'wrangler.toml');
const SCOPE = 'assets/liora/projects';
const IMAGE = /\.(jpe?g|png|webp|avif|gif)$/i;
const ORIGIN = process.env.R2_IMAGES_ORIGIN || 'https://nuevaliving.com';
const BUCKET = 'nuevaliving';
const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif' };

const readManifest = () => (fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {});
const writeManifest = (m) => {
  const sorted = Object.fromEntries(Object.keys(m).sort().map((k) => [k, m[k]]));
  fs.writeFileSync(MANIFEST, JSON.stringify(sorted, null, 1) + '\n');
};
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const inGit = () => {
  try { git(['rev-parse', '--is-inside-work-tree']); return true; } catch { return false; }
};

// Image files on disk under projects/ that git ignores: the ones that must be in R2.
function ignoredImages(prefix = SCOPE) {
  if (!inGit()) return [];
  return git(['ls-files', '--others', '--ignored', '--exclude-standard', '--', prefix])
    .split('\n').filter((p) => p && IMAGE.test(p));
}

function check() {
  const m = readManifest();
  const problems = [];
  for (const [key, { sha256: want }] of Object.entries(m)) {
    const file = path.join(ROOT, key);
    if (!fs.existsSync(file)) problems.push(`missing on disk: ${key}`);
    else if (sha256(fs.readFileSync(file)) !== want) problems.push(`differs from the manifest (re-run push): ${key}`);
  }
  for (const key of ignoredImages()) {
    if (!m[key]) problems.push(`not in git and not in R2 -- run \`node scripts/r2_images.mjs push\`: ${key}`);
  }
  if (problems.length) {
    console.error(`r2_images: ${problems.length} problem(s)\n  ` + problems.slice(0, 40).join('\n  '));
    if (problems.length > 40) console.error(`  ... and ${problems.length - 40} more`);
    process.exit(1);
  }
  console.log(`r2_images: ${Object.keys(m).length} R2 image(s) present and matching`);
}

async function sync() {
  const m = readManifest();
  // Only missing files. A file that is present but differs is a local edit (a re-crop
  // keeps its name): overwriting it would lose the work, so check() reports it instead.
  const todo = Object.entries(m).filter(([key]) => !fs.existsSync(path.join(ROOT, key)));
  let failed = 0;
  const queue = [...todo];
  async function worker() {
    for (let item; (item = queue.shift()); ) {
      const [key, { sha256: want }] = item;
      const url = `${ORIGIN}/${key.split('/').map(encodeURIComponent).join('/')}`;
      try {
        let res;
        for (let attempt = 0; attempt < 3; attempt++) {
          res = await fetch(url, { headers: { 'cache-control': 'no-cache' } });
          if (res.ok) break;
          await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        if (sha256(buf) !== want) throw new Error('hash does not match the manifest');
        fs.mkdirSync(path.dirname(path.join(ROOT, key)), { recursive: true });
        fs.writeFileSync(path.join(ROOT, key), buf);
      } catch (e) {
        failed++;
        console.error(`r2_images: could not fetch ${key}: ${e.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  if (failed) process.exit(1);
  if (todo.length) console.log(`r2_images: fetched ${todo.length} file(s) from ${ORIGIN}`);
  check();
}

function writeAllowlist(m) {
  const current = fs.existsSync(PUBLISHED) ? JSON.parse(fs.readFileSync(PUBLISHED, 'utf8')) : [];
  const merged = [...new Set([...current, ...Object.keys(m)])].sort();
  fs.writeFileSync(PUBLISHED, JSON.stringify(merged, null, 1) + '\n');
}

// One route per project directory: route patterns may only end in a wildcard.
function ensureRoutes(slugs) {
  let toml = fs.readFileSync(WRANGLER_TOML, 'utf8');
  let added = 0;
  for (const slug of slugs) {
    const pattern = `nuevaliving.com/${SCOPE}/${slug}/*`;
    if (toml.includes(`"${pattern}"`)) continue;
    toml += `\n[[routes]]\npattern = "${pattern}"\nzone_name = "nuevaliving.com"\n`;
    added++;
  }
  if (added) fs.writeFileSync(WRANGLER_TOML, toml);
  return added;
}

function push() {
  const arg = process.argv.find((a) => a.startsWith('--project='));
  const prefix = arg ? `${SCOPE}/${arg.slice(10)}` : SCOPE;
  const m = readManifest();
  // New files, and manifest files whose bytes changed (a re-crop keeps its name).
  const keys = [...new Set([...ignoredImages(prefix), ...Object.keys(m).filter((k) => k.startsWith(prefix + '/'))])]
    .filter((k) => fs.existsSync(path.join(ROOT, k)))
    .filter((k) => !m[k] || m[k].sha256 !== sha256(fs.readFileSync(path.join(ROOT, k))));
  if (!keys.length) { console.log('r2_images: nothing new to upload'); return; }
  console.log(`r2_images: uploading ${keys.length} file(s) to R2 bucket ${BUCKET}`);
  for (const key of keys) {
    const buf = fs.readFileSync(path.join(ROOT, key));
    const ext = key.split('.').pop().toLowerCase();
    execFileSync('npx', ['--yes', 'wrangler', 'r2', 'object', 'put', `${BUCKET}/${key}`, '--remote',
      '--file', path.join(ROOT, key),
      '--content-type', TYPES[ext] || 'application/octet-stream',
      '--cache-control', 'public, max-age=31536000, immutable'], { cwd: WORKER, stdio: ['ignore', 'ignore', 'inherit'] });
    m[key] = { size: buf.length, sha256: sha256(buf) };
  }
  writeManifest(m);
  writeAllowlist(m);
  const slugs = [...new Set(Object.keys(m).map((k) => k.slice(SCOPE.length + 1).split('/')[0]))];
  const routes = ensureRoutes(slugs);
  console.log(`r2_images: manifest updated, ${routes} new worker route(s); deploying the worker`);
  execFileSync('npx', ['--yes', 'wrangler', 'deploy'], { cwd: WORKER, stdio: 'inherit' });
  console.log('r2_images: done. Commit content/r2-images.json and infra/media-worker/ with the project.');
}

const cmd = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'sync';
if (cmd === 'sync') await sync();
else if (cmd === 'check') check();
else if (cmd === 'push') push();
else { console.error(`unknown command ${cmd}`); process.exit(2); }

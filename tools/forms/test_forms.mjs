// Submits every lead form on every built page, in every language, in headless Chrome.
//
//   cd tools/forms && npm install        (once; uses the installed Google Chrome)
//   node tools/forms/test_forms.mjs [dist] [path-regex]
//
// The lead endpoint (/.netlify/functions/nueva-lead) and the ambassador registration
// (crm.nuevaliving.com/api/referrals/register) are answered here with a CRM-style accept, so
// nothing reaches the CRM; every other third-party request is dropped. For each form it checks:
//   - a form that asks for an email is wired to the lead endpoint and bound to the submit handler;
//   - filling the required fields makes it valid (no hidden or unexpected required field);
//   - submitting posts the email and the consent, and the visitor sees the success message.
// Writes tools/forms/report.txt and exits 1 on any failure.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.argv[2] || path.join(HERE, '../../dist'));
const ONLY = process.argv[3] ? new RegExp(process.argv[3]) : null;
const WORKERS = 8;
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain' };
const TEST_EMAIL = 'formtest@example.com';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST, OPTIONS' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  if (p.endsWith('/')) p += 'index.html';
  let file = path.join(ROOT, p);
  if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  if (/\.(mp4|pdf)$/.test(file)) { res.writeHead(204); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const BASE = `http://127.0.0.1:${server.address().port}`;

const pages = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (!['assets', 'netlify'].includes(entry.name)) walk(full); continue; }
    if (!entry.name.endsWith('.html')) continue;
    const rel = path.relative(ROOT, full);
    if (ONLY && !ONLY.test(rel)) continue;
    if (/<form\b/i.test(fs.readFileSync(full, 'utf8'))) pages.push(rel);
  }
})(ROOT);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });
const results = [];
let next = 0;

async function testPage(page, rel) {
  const errors = [];
  page.removeAllListeners('pageerror');
  page.on('pageerror', (error) => errors.push(String(error.message || error).slice(0, 200)));
  await page.goto(`${BASE}/${rel}`, { waitUntil: 'load', timeout: 30000 });
  const forms = await page.evaluate(() => [...document.querySelectorAll('form')].map((form, i) => ({
    i,
    lead: form.matches('[data-crm-lead], [action="/.netlify/functions/nueva-lead"], [data-ambassador-register]'),
    // The ambassador registration has its own inline handler and endpoint (crm.nuevaliving.com).
    bound: form.dataset.nuevaLeadBound === 'true' || form.matches('[data-ambassador-register]'),
    name: form.getAttribute('name') || form.id || form.className || `form ${i}`,
    hasEmail: !!form.querySelector('input[type="email"], input[name="email"]')
  })));
  const out = [];
  for (const form of forms) {
    if (!form.lead) {
      if (form.hasEmail) out.push({ ...form, ok: false, why: 'asks for an email but is not wired to the lead endpoint' });
      continue;
    }
    if (!form.bound) { out.push({ ...form, ok: false, why: 'lead form never bound to the submit handler' }); continue; }
    page.__posts.length = 0;
    const filled = await page.evaluate((i, email) => {
      const form = document.querySelectorAll('form')[i];
      const set = (el, value) => {
        el.value = value;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      for (const el of form.querySelectorAll('input, select, textarea')) {
        if (el.type === 'hidden' || el.disabled || !el.required) continue;
        const name = (el.name || '').toLowerCase();
        if (el.type === 'checkbox' || el.type === 'radio') { el.checked = true; continue; }
        if (el.tagName === 'SELECT') { const option = [...el.options].find((o) => o.value); if (option) set(el, option.value); continue; }
        if (el.type === 'email' || name.includes('email')) set(el, email);
        else if (el.type === 'tel' || name.includes('phone')) set(el, '+34600000000');
        else if (name.includes('first')) set(el, 'Formtest');
        else if (name.includes('last')) set(el, 'Check');
        else if (el.type === 'number') set(el, el.min || '1');
        else set(el, 'Formtest');
      }
      const invalid = [...form.querySelectorAll(':invalid')].filter((el) => el !== form)
        .map((el) => `${el.name || el.type}: ${el.validationMessage}`);
      const button = form.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
      if (!invalid.length && button) form.requestSubmit(button);
      return { invalid, hasButton: !!button };
    }, form.i, TEST_EMAIL);
    if (filled.invalid.length) { out.push({ ...form, ok: false, why: `still invalid after filling the required fields: ${filled.invalid.join('; ')}` }); continue; }
    if (!filled.hasButton) { out.push({ ...form, ok: false, why: 'no submit button' }); continue; }
    let state = 'pending';
    for (let tick = 0; tick < 50 && state === 'pending'; tick++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      state = await page.evaluate((i) => {
        const form = document.querySelectorAll('form')[i];
        if (form.querySelector('.is-sent')) return 'sent';
        const error = form.querySelector('.is-error');
        return error ? `error: ${(error.textContent || '').slice(0, 120)}` : 'pending';
      }, form.i);
    }
    const post = page.__posts.find((p) => p.email === TEST_EMAIL);
    const consentOk = post && (post.consent === true || post.marketing_opt_in === true);
    const ok = state === 'sent' && !!post && consentOk;
    out.push({ ...form, ok, why: ok ? '' : `state=${state}, posted=${!!post}${post && !consentOk ? ', no consent in the payload' : ''}` });
  }
  return { rel, forms: out, errors };
}

async function worker() {
  const page = await browser.newPage();
  page.__posts = [];
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: CORS });
    if ((url.includes('/.netlify/functions/nueva-lead') || url.endsWith('/api/referrals/register')) && req.method() === 'POST') {
      let body = {};
      try { body = JSON.parse(req.postData() || '{}'); } catch { /* recorded as not posted */ }
      page.__posts.push(body);
      return req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ success: true, ok: true, lead_id: 'formtest' }) });
    }
    if (url.startsWith(BASE)) return req.continue();
    return req.abort();
  });
  while (next < pages.length) {
    const rel = pages[next++];
    try { results.push(await testPage(page, rel)); }
    catch (error) { results.push({ rel, forms: [], errors: [], crash: String(error.message).slice(0, 200) }); }
  }
  await page.close();
}
await Promise.all(Array.from({ length: WORKERS }, worker));
await browser.close();
server.close();

let submitted = 0;
let failed = 0;
const lines = [];
const byName = {};
for (const result of results.sort((a, b) => a.rel.localeCompare(b.rel))) {
  if (result.crash) { failed++; lines.push(`CRASH ${result.rel}: ${result.crash}`); }
  for (const form of result.forms) {
    submitted++;
    byName[form.name] = (byName[form.name] || 0) + 1;
    if (!form.ok) { failed++; lines.push(`FAIL ${result.rel} [${form.name}]: ${form.why}`); }
  }
  for (const error of new Set(result.errors)) lines.push(`JSERR ${result.rel}: ${error}`);
}
const summary = `pages ${results.length}, lead forms submitted ${submitted}, failures ${failed}, pages with script errors ${results.filter((r) => r.errors.length).length}`;
fs.writeFileSync(path.join(HERE, 'report.txt'), [summary, JSON.stringify(byName), ...lines].join('\n') + '\n');
console.log(summary);
console.log(JSON.stringify(byName));
console.log(lines.slice(0, 40).join('\n'));
process.exit(failed ? 1 : 0);

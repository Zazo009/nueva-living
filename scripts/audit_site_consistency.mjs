import fs from 'node:fs';
import { projectAreaRule, AREA_DISPLAY_NAMES } from './lib/project_area.mjs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { FLOOR_PARTS } from './lib/unit_floor_parts.mjs';
import { UNIT_FLOORS } from './lib/unit_floor_translations.mjs';
import { localizeProject } from './lib/i18n.mjs';
import { FOOTER_COMPANY_LINKS, FOOTER_EXPLORE_LINKS, FOOTER_LEGAL_LINKS, FOOTER_ASSISTANTS, FOOTER_CONTACT, COSTA_BRIDGE } from './lib/site_footer.mjs';
import { imageHash, readManifest, projectImagePaths } from './lib/image_review.mjs';
import { realNameIsPublic } from './lib/real_name.mjs';
import { projectSizes } from './lib/unit_size.mjs';

const root = process.cwd();
const dist = path.join(root, 'dist');
const failures = [];
const warnings = [];
const expectedNavTargets = [
  'guides.html',
  'about.html',
  'developments.html',
  'areas.html',
  'advisory.html',
  'contact.html'
];

function fail(file, message) {
  failures.push(`${file}: ${message}`);
}

function warn(file, message) {
  warnings.push(`${file}: ${message}`);
}

// The mobile menu now contains a nested <div> (the Guides submenu panel),
// so a non-greedy match to the first </div> stops early and reports the
// links after it as missing. Walk the tag stack to the real closing tag
// instead.
function extractMobileMenu(html) {
  const open = html.match(/<div class="mobile-menu"[^>]*>/i);
  if (!open) return '';
  const start = open.index + open[0].length;
  const tag = /<(\/?)div\b[^>]*>/gi;
  tag.lastIndex = start;
  let depth = 1;
  let match;
  while ((match = tag.exec(html))) {
    depth += match[1] ? -1 : 1;
    if (depth === 0) return html.slice(start, match.index);
  }
  return html.slice(start);
}

function localTarget(file, rawTarget) {
  const target = rawTarget.split('#')[0].split('?')[0];
  if (!target || /^(?:https?:|mailto:|tel:|data:|blob:|javascript:|#|\/\.netlify\/)/i.test(rawTarget)) {
    return null;
  }
  if (target.startsWith('/')) {
    return path.join(dist, target === '/' ? 'index.html' : target.slice(1));
  }
  return path.resolve(path.dirname(file), target);
}

if (!fs.existsSync(dist)) {
  throw new Error('dist does not exist. Run node scripts/build_dist.mjs first.');
}

const htmlFiles = fs.readdirSync(dist)
  .filter((file) => file.endsWith('.html'))
  .sort();

for (const name of htmlFiles) {
  const file = path.join(dist, name);
  const html = fs.readFileSync(file, 'utf8');
  // The system stylesheet is inlined into a <style data-nueva-system> block
  // by build_dist rather than linked, so there is no versioned href to count.
  // The intent of this check is unchanged: exactly one copy of it, and it
  // must win the cascade against the linked stylesheets (asserted below).
  const systemStyles = html.match(/<style data-nueva-system>/g) || [];
  const trackingScripts = html.match(/assets\/liora\/nueva-tracking\.js\?v=[a-z0-9]+/gi) || [];

  if (systemStyles.length !== 1) {
    fail(name, `expected one inlined Nueva system stylesheet, found ${systemStyles.length}`);
  }
  if (trackingScripts.length !== 1) {
    fail(name, `expected one versioned Nueva tracking script, found ${trackingScripts.length}`);
  }
  if (!/<head>[\s\S]*assets\/liora\/nueva-tracking\.js\?v=[a-z0-9]+[\s\S]*<\/head>/i.test(html)) {
    fail(name, 'Nueva tracking script is not loaded from the document head');
  }

  // The inlined block must come after every linked stylesheet, or the linked
  // sheets override it on equal specificity -- which is exactly how the card
  // CTA silently lost its colour during the redesign.
  const lastLink = html.lastIndexOf('rel="stylesheet"');
  const systemStyleAt = html.indexOf('<style data-nueva-system>');
  if (systemStyleAt !== -1 && lastLink !== -1 && systemStyleAt < lastLink) {
    fail(name, 'Nueva system stylesheet is not the final stylesheet');
  }

  const ids = [...html.matchAll(/\sid="([^"]+)"/gi)].map((match) => match[1]);
  const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  if (duplicates.length) {
    fail(name, `duplicate IDs: ${duplicates.join(', ')}`);
  }

  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  if (!title) fail(name, 'missing page title');

  for (const match of html.matchAll(/<button\b([^>]*)>/gi)) {
    if (!/\btype="(?:button|submit|reset)"/i.test(match[1])) {
      fail(name, 'button without an explicit type attribute');
    }
  }

  for (const match of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attributes = match[1];
    const script = match[2].trim();
    if (!script || /\bsrc=/i.test(attributes) || /application\/ld\+json/i.test(attributes)) continue;
    try {
      new vm.Script(script, { filename: `${name}:inline-script` });
    } catch (error) {
      fail(name, `inline JavaScript syntax error: ${error.message}`);
    }
  }

  if (!html.includes('class="site-nav"') && name !== 'index.html') {
    warn(name, 'does not use the shared secondary-page navigation');
  } else if (name !== 'index.html') {
    const desktopNav = html.match(/<nav class="site-nav">([\s\S]*?)<\/nav>/i)?.[1] || '';
    const mobileNav = extractMobileMenu(html);
    for (const target of expectedNavTargets) {
      if (!desktopNav.includes(`href="${target}"`)) {
        fail(name, `desktop navigation is missing ${target}`);
      }
      if (!mobileNav.includes(`href="${target}"`)) {
        fail(name, `mobile navigation is missing ${target}`);
      }
    }
  }

  // Every page carries two language switchers: one in the desktop header,
  // one in the burger menu. Both are injected by find/replace against
  // anchors in hand-authored markup, so a nav edit can quietly stop an
  // anchor matching and drop a switcher with no build error -- which is
  // exactly how the desktop switcher disappeared from four pages and the
  // mobile one from every locale homepage. Assert the count instead.
  const switcherCount = (html.match(/class="lang-switcher"/g) || []).length;
  if (switcherCount !== 2) {
    fail(name, `expected 2 language switchers (desktop + mobile), found ${switcherCount}`);
  }

  // Likewise the nav submenus, which share the same injection risk. There are
  // two of them now -- Areas and Guides -- and each appears once in the desktop
  // nav and once in the drawer. Counting the total would hide one submenu going
  // missing while the other doubled, so count each by the label it opens with.
  const dropdownCount = (html.match(/<details class="nav-dropdown"/g) || []).length;
  if (dropdownCount !== 4) {
    fail(name, `expected 4 nav submenus (Areas and Guides, desktop + mobile), found ${dropdownCount}`);
  }

  const attributes = [...html.matchAll(/\s(?:href|src|poster)="([^"]+)"/gi)];
  for (const [, rawTarget] of attributes) {
    const target = localTarget(file, rawTarget);
    if (target && !fs.existsSync(target)) {
      fail(name, `missing local target ${rawTarget}`);
    }
  }
}

// Indexable pages and sitemap URLs must be the same set.
//
// These drifted once already: the five locale copies of each legal page
// carried no robots meta while their English original was noindex, so 15
// pages were indexable but deliberately absent from the sitemap -- Google
// told to ignore them by intent and to find them in practice. Comparing
// the two sets catches either half of that going wrong: a page excluded
// from the sitemap but left indexable, or a sitemap URL that turns out to
// be noindex.
{
  const sitemapPath = path.join(dist, 'sitemap.xml');
  if (fs.existsSync(sitemapPath)) {
    const xml = fs.readFileSync(sitemapPath, 'utf8');
    const listed = new Set(
      [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
        .map((match) => match[1].replace(/^https?:\/\/[^/]+\//, '').replace(/\/$/, '/index.html') || 'index.html')
    );

    const indexable = [];
    for (const file of everyHtmlFile(dist)) {
      const html = fs.readFileSync(file, 'utf8');
      if (/<meta name="robots" content="[^"]*noindex/i.test(html)) continue;
      indexable.push(path.relative(dist, file));
    }

    for (const page of indexable) {
      if (!listed.has(page)) {
        fail(page, 'is indexable but not listed in sitemap.xml -- either add it or mark it noindex');
      }
    }
    for (const url of listed) {
      const target = path.join(dist, url);
      if (fs.existsSync(target) && /<meta name="robots" content="[^"]*noindex/i.test(fs.readFileSync(target, 'utf8'))) {
        fail(url, 'is listed in sitemap.xml but is noindex');
      }
    }
  }
}

// Every in-page link must land on a section that exists, in every language.
// The property pages' sub-nav is the reason: its entries are conditional
// (media only when there are images, payment terms only when the project has
// a construction timeline), so a link and its section can drift apart and
// the tab then silently scrolls nowhere. This walks the locale directories
// too, which the checks above do not.
function everyHtmlFile(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (entry.name === 'assets' || entry.name === 'content') continue;
      out.push(...everyHtmlFile(path.join(dir, entry.name)));
    } else if (entry.name.endsWith('.html')) {
      out.push(path.join(dir, entry.name));
    }
  }
  return out;
}

for (const file of everyHtmlFile(dist)) {
  const html = fs.readFileSync(file, 'utf8');
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]));
  const targets = new Set([...html.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]));
  for (const target of targets) {
    if (target && !ids.has(target)) {
      fail(path.relative(dist, file), `in-page link #${target} has no matching element`);
    }
  }
}

const cssFile = path.join(dist, 'assets/liora/nueva-system.css');
if (!fs.existsSync(cssFile)) {
  fail('assets/liora/nueva-system.css', 'missing from dist');
} else {
  const css = fs.readFileSync(cssFile, 'utf8');
  const open = (css.match(/{/g) || []).length;
  const close = (css.match(/}/g) || []).length;
  if (open !== close) fail('assets/liora/nueva-system.css', `unbalanced braces (${open}/${close})`);
}

// The hero H1 is not allowed to break inside a word -- "Guadalobon" splitting
// into "Guadalobo / n" is what this exists to stop. The stylesheet caps the
// font size using --hero-title-run, the longest run of characters in the title
// that has no break opportunity in it. If that number is ever smaller than the
// title actually contains, the cap is too generous and the word breaks again.
// Recompute it from the rendered markup and compare, on every locale of every
// project page.
function heroTitleRunFromMarkup(nameHtml) {
  const text = nameHtml
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&[a-z]+;|&#\d+;/gi, 'x');
  return text
    .split(/[\s\u00a0]+|(?<=-)|(?<=\u2013)|(?<=\u2014)/)
    .reduce((longest, run) => Math.max(longest, run.trim().length), 0);
}

// htmlFiles above is English-only and holds bare filenames; the hero title
// has to hold up in every locale, so enumerate dist and its locale folders.
const propertyPages = [dist, ...fs.readdirSync(dist, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && /^[a-z]{2}$/.test(entry.name))
  .map((entry) => path.join(dist, entry.name))]
  .flatMap((dir) => fs.readdirSync(dir)
    .filter((name) => name.startsWith('property-') && name.endsWith('.html'))
    .map((name) => path.join(dir, name)));

let heroTitlesChecked = 0;
for (const file of propertyPages) {
  const relative = path.relative(dist, file);
  const html = fs.readFileSync(file, 'utf8');
  const nameMatch = html.match(/<span class="hero-title-name">([\s\S]*?)<\/span>/);
  if (!nameMatch) continue;
  const runMatch = html.match(/<h1 class="hero-title"[^>]*--hero-title-run:\s*(\d+)/);
  if (!runMatch) {
    fail(relative, 'hero H1 has no --hero-title-run, so its font size is not capped '
      + 'and a long project name will break mid-word');
    continue;
  }
  heroTitlesChecked += 1;
  const declared = Number(runMatch[1]);
  const actual = heroTitleRunFromMarkup(nameMatch[1]);
  if (declared < actual) {
    fail(relative, `--hero-title-run is ${declared} but the title contains an unbreakable `
      + `run of ${actual} characters, so the font size cap is too generous and the word will split`);
  }
}

// {count} is a build-time placeholder resolved by resolveCount() for segment
// titles and H1s. It leaked into the JSON-LD and the og:/twitter: tags, so
// structured data advertised a literal "{count} New-Build Apartments..." on
// every segment page. The only legitimate survivor is a data-i18n-* attribute,
// which is a client-side template the discovery script fills in at runtime.
const countPlaceholderPages = [dist, ...fs.readdirSync(dist, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && /^[a-z]{2}$/.test(entry.name))
  .map((entry) => path.join(dist, entry.name))]
  .flatMap((dir) => fs.readdirSync(dir)
    .filter((name) => name.endsWith('.html'))
    .map((name) => path.join(dir, name)));

for (const file of countPlaceholderPages) {
  const html = fs.readFileSync(file, 'utf8');
  if (!html.includes('{count}')) continue;
  const stripped = html.replace(/\sdata-i18n-[a-z-]+="[^"]*"/g, '');
  if (stripped.includes('{count}')) {
    fail(path.relative(dist, file), 'an unresolved {count} placeholder reaches the page outside a '
      + 'data-i18n-* attribute -- it is being published to readers or to search engines');
  }
}

// Every form that posts a lead to the CRM carries a hidden honeypot. The CRM
// treats a filled one as decisive spam, so a form that ships without the field
// simply loses that protection -- silently, and only for that one form. Before
// this check the newsletter had a honeypot and all eleven actual lead forms
// did not, which is the shape of gap it exists to catch.
let leadFormsChecked = 0;
for (const file of countPlaceholderPages) {
  const html = fs.readFileSync(file, 'utf8');
  const relative = path.relative(dist, file);
  for (const match of html.matchAll(/<form[^>]*\bdata-crm-lead\b[^>]*>([\s\S]*?)<\/form>/g)) {
    leadFormsChecked += 1;
    const nameAttr = match[0].match(/name="([^"]+)"/);
    const formName = nameAttr ? nameAttr[1] : 'unnamed form';
    if (!/name="honeypot"/.test(match[1])) {
      fail(relative, `the CRM lead form "${formName}" has no hidden honeypot field, so bot `
        + 'submissions reach the CRM unflagged');
    }
  }
}

// Some lead forms are authored inside the JavaScript bundles and injected at
// runtime, so they never appear in the built HTML the check above walks. The
// shortlist form is one, and it shipped without a honeypot for exactly that
// reason. Scan the scripts for the same marker.
for (const name of fs.readdirSync(path.join(dist, 'assets', 'liora')).filter((f) => f.endsWith('.js'))) {
  const source = fs.readFileSync(path.join(dist, 'assets', 'liora', name), 'utf8');
  for (const match of source.matchAll(/<form[^>]*\bdata-crm-lead\b[^>]*>([\s\S]{0,4000}?)<\/form>/g)) {
    leadFormsChecked += 1;
    if (!/name=.honeypot./.test(match[1])) {
      fail(`assets/liora/${name}`, 'a CRM lead form written in JavaScript has no hidden honeypot '
        + 'field, so bot submissions from it reach the CRM unflagged');
    }
  }
  // And the client picks payload fields by name rather than serialising the
  // form, so the field has to be read explicitly or it never gets sent.
  if (/buildLeadPayload/.test(source) && !/\[name="honeypot"\]/.test(source)) {
    fail(`assets/liora/${name}`, 'buildLeadPayload does not read [name="honeypot"], so the hidden '
      + 'field is never included in the payload sent to the CRM');
  }
}

// Structured data now uses @id so the company and its founder are one
// entity across the site rather than a fresh node minted per page. That only
// works if a reference resolves: the about page referenced the Organization by
// @id while the Organization node itself lived only on the homepage, leaving
// the one fact that page exists to assert -- who this person works for --
// hanging on a parser's willingness to go looking. Every {"@id": ...}
// reference must have a node defining that id on the same page.
let schemaRefsChecked = 0;
for (const file of countPlaceholderPages) {
  const html = fs.readFileSync(file, 'utf8');
  const relative = path.relative(dist, file);
  const defined = new Set();
  const referenced = new Map();

  const visit = (node, isRoot) => {
    if (Array.isArray(node)) return node.forEach((child) => visit(child, isRoot));
    if (!node || typeof node !== 'object') return;
    const id = node['@id'];
    // A node that carries @type as well as @id defines the entity; a bare
    // {"@id": ...} is a reference to one defined elsewhere.
    if (id && node['@type']) defined.add(id);
    else if (id && Object.keys(node).length === 1) referenced.set(id, true);
    for (const value of Object.values(node)) visit(value, false);
  };

  for (const block of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let parsed;
    try {
      parsed = JSON.parse(block[1]);
    } catch (error) {
      fail(relative, `JSON-LD does not parse: ${error.message}`);
      continue;
    }
    visit(parsed, true);
  }

  for (const id of referenced.keys()) {
    schemaRefsChecked += 1;
    if (!defined.has(id)) {
      fail(relative, `JSON-LD references the entity ${id} but no node on this page defines it, `
        + 'so the reference does not resolve');
    }
  }
}

// The buying guides state tax rates, statutory guarantee periods and warranty
// law. They shipped for weeks carrying only WebPage + BreadcrumbList -- the
// same assertions with no named author and no dates, which is the weakest
// possible posture for advice about a purchase this size. A guide that loses
// its byline or its Article block loses that silently, on one page.
let guidesChecked = 0;
for (const file of countPlaceholderPages) {
  const name = path.basename(file);
  if (!name.startsWith('guide-')) continue;
  const relative = path.relative(dist, file);
  const html = fs.readFileSync(file, 'utf8');
  guidesChecked += 1;

  if (!/class="guide-byline"/.test(html)) {
    fail(relative, 'a buying guide with no visible byline -- readers cannot see who stands '
      + 'behind advice on tax, guarantees or warranty law');
  }

  let article = null;
  for (const block of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let parsed;
    try {
      parsed = JSON.parse(block[1]);
    } catch {
      continue;
    }
    for (const node of Array.isArray(parsed) ? parsed : [parsed]) {
      if (node && node['@type'] === 'Article') article = node;
    }
  }

  if (!article) {
    fail(relative, 'a buying guide with no Article schema, so it names no author and no dates');
    continue;
  }
  for (const field of ['author', 'publisher', 'datePublished', 'dateModified']) {
    if (!article[field]) fail(relative, `the guide's Article schema has no ${field}`);
  }
  const bylineDate = html.match(/data-guide-updated datetime="(\d{4}-\d{2}-\d{2})"/)?.[1];
  if (bylineDate && article.dateModified && bylineDate !== article.dateModified) {
    fail(relative, `the visible byline says the guide was updated ${bylineDate} but its Article `
      + `schema says ${article.dateModified} -- readers and search engines are told different things`);
  }
}

// The new-build prices page is computed from the project files, and the developments page is
// computed from the same files by a different builder. They must agree: every project the page
// lists has a card on the developments page, at the same price, and the page lists all of them.
// A project added, archived or re-priced in one place and not the other fails here.
let pricesPageChecked = 0;
{
  const pagePath = path.join(dist, 'guide-new-build-prices-costa-del-sol.html');
  const devPath = path.join(dist, 'developments.html');
  if (fs.existsSync(pagePath) && fs.existsSync(devPath)) {
    const dev = fs.readFileSync(devPath, 'utf8');
    const cards = new Map();
    for (const m of dev.matchAll(/<article class="project-card[^>]*>/g)) {
      const get = (name) => (new RegExp(`${name}="([^"]*)"`).exec(m[0]) || [])[1];
      if (get('data-card-url')) cards.set(get('data-card-url'), { price: Number(get('data-price')), area: get('data-area') });
    }
    const page = fs.readFileSync(pagePath, 'utf8');
    const rows = [...page.matchAll(/<tr><th scope="row"><a href="(property-[^"]+\.html)">[^<]*<\/a><\/th><td>[^<]*<\/td><td class="n">€([\d,]+)<\/td>/g)];
    const stated = Number(/<article class="card"><h3>(\d+)<\/h3>/.exec(page)?.[1]);
    pricesPageChecked = rows.length;
    for (const [, href, amount] of rows) {
      const card = cards.get(href);
      if (!card) fail('guide-new-build-prices-costa-del-sol.html', `lists ${href}, which has no card on the developments page`);
      else if (card.price !== Number(amount.replace(/,/g, ''))) {
        fail('guide-new-build-prices-costa-del-sol.html', `${href} is listed at €${amount} but its card says ${card.price}`);
      }
    }
    if (rows.length !== cards.size) {
      fail('guide-new-build-prices-costa-del-sol.html', `lists ${rows.length} projects but the developments page shows ${cards.size}`);
    }
    if (stated !== rows.length) {
      fail('guide-new-build-prices-costa-del-sol.html', `states ${stated} projects covered but lists ${rows.length}`);
    }
  }
}

// Accessibility fixes that are invisible by construction, and therefore the
// easiest kind to lose: nothing looks wrong when they regress.
let a11yPagesChecked = 0;
for (const file of countPlaceholderPages) {
  const relative = path.relative(dist, file);
  const html = fs.readFileSync(file, 'utf8');
  a11yPagesChecked += 1;

  // WCAG 2.4.1 -- injected by build_dist, so a change to that pipeline drops it
  // from every page at once rather than from one.
  if (!/data-skip-link/.test(html)) {
    fail(relative, 'no skip link, so a keyboard user must tab through the whole navigation '
      + 'on every page');
  } else if (!/<main[^>]*\sid="main-content"/.test(html)) {
    fail(relative, 'has a skip link but no #main-content for it to land on');
  }

  // WCAG 1.3.1 / 4.1.2 -- the visible label sits in a <div>, so the association
  // is explicit and silently droppable. A screen reader gets "slider" without it.
  for (const control of html.matchAll(/<input[^>]*\bdata-calc-(price-range|price|deposit|term)\b[^>]*>/g)) {
    if (!/aria-labelledby=|aria-label=/.test(control[0])) {
      fail(relative, `the calculator's ${control[1]} control has no accessible name`);
    }
  }
}

// Enquiry context travels in the fragment, not a
// query string. Each distinct ?intent=<project> - <unit> was a separate
// crawlable URL serving the byte-identical contact page, and the site rendered
// 1,987 of them; the retired ?private-viewing=1&project=<slug> added 600 more. Google
// consolidated them correctly via canonical, so nothing was mis-indexed -- it
// was simply a thousand duplicate URLs offered to the crawler for no gain.
//
// Readers still accept the query string, so links already in the wild keep
// working. What must not come back is the site *rendering* them.
let internalLinksScanned = 0;
for (const file of countPlaceholderPages) {
  const relative = path.relative(dist, file);
  const html = fs.readFileSync(file, 'utf8');
  for (const match of html.matchAll(/href="([^"]+)"/g)) {
    const href = match[1];
    // a link is internal when its host is ours -- not when our address merely appears in its query,
    // as it does in the "Ask an AI" links, which carry the page's own URL inside the question
    if (/^(?:https?:)?\/\//.test(href) && !/^(?:https?:)?\/\/(?:www\.)?nuevaliving\.com(?:[/?#]|$)/.test(href)) continue;
    if (/^(?:mailto|tel):/.test(href)) continue;
    const query = href.split('#')[0].split('?')[1];
    if (!query) continue;
    internalLinksScanned += 1;
    // ?v= is the asset cache-buster on stylesheets and scripts, not a page URL.
    if (/^v=[A-Za-z0-9]+$/.test(query)) continue;
    fail(relative, `an internal link carries a query string ("?${query.slice(0, 48)}"), which gives `
      + 'Google a separate crawlable URL for the same document -- put the state in the fragment');
  }
}

// Titles were only ever checked in English, and three separate faults hid in
// the locale copies: an <em>-less half-translated H1 reading "84 New-Build
// Lägenheter och takvåningar for Sale in Marbella", a doubled brand suffix,
// and six titles running to 67 characters because seoTitle's shortening step
// split the property type on English conjunctions and silently no-opped for
// Polish, Dutch and Norwegian.
let localeTitlesChecked = 0;
const decodeEntities = (value) => value
  .replace(/&amp;/g, '&').replace(/&middot;/g, '·').replace(/&nbsp;/g, ' ')
  .replace(/&[a-z]+;/gi, 'x');

for (const file of countPlaceholderPages) {
  const relative = path.relative(dist, file);
  const html = fs.readFileSync(file, 'utf8');
  const locale = /^([a-z]{2})\//.exec(relative)?.[1] || 'en';
  const match = html.match(/<title>([\s\S]*?)<\/title>/);
  if (!match) {
    fail(relative, 'no <title>');
    continue;
  }
  localeTitlesChecked += 1;
  const title = decodeEntities(match[1]).trim();

  if (title.length > 62) {
    fail(relative, `<title> is ${title.length} characters, over the 62 that survive in a result: `
      + `"${title.slice(0, 60)}"`);
  }
  // "Nueva Living | Nueva Living" -- the builder appends the brand and some
  // overlays already carried it.
  if ((title.match(/Nueva Living/g) || []).length > 1 && !/why-nueva|om-oss|about/.test(relative)) {
    fail(relative, `<title> names the brand twice: "${title}"`);
  }
  // English fragments stranded in a translated title by a stale find string.
  if (locale !== 'en' && /\b(New-Build|for Sale)\b/.test(title)) {
    fail(relative, `<title> is part-translated -- an English fragment survives: "${title}"`);
  }
}

// Canonical form of every URL the site publishes about itself.
//
// Two live defects, both found in the Google Business Profile rather than in
// the build: the website field pointed at https://www.nuevaliving.com/ (which
// 301s to the apex, so the profile and the site never asserted the same URL),
// and the Facebook profile was claimed over plain http. Neither broke a page.
// Both weakened exactly the signal -- one company, one set of URLs -- that
// `sameAs`, `url` and <link rel="canonical"> exist to send.
//
// The site is the half we control at build time, so it is the half that gets
// checked: nothing we publish may point at the www host, and no URL we claim
// as our own may be unencrypted.
const CANONICAL_HOST = 'https://nuevaliving.com';
let selfUrlsChecked = 0;

for (const file of everyHtmlFile(dist)) {
  const relative = path.relative(dist, file);
  const html = fs.readFileSync(file, 'utf8');

  const wwwHits = html.match(/https?:\/\/www\.nuevaliving\.com[^"'\s<>]*/g) || [];
  for (const hit of wwwHits) {
    fail(relative, `publishes the www host, which 301s to the apex: "${hit}" `
      + `-- use ${CANONICAL_HOST} so the profile, the sitemap and the page all name one URL`);
  }

  // Only URLs the site claims as its own identity, not arbitrary outbound links.
  const schemaBlocks = html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g) || [];
  for (const block of schemaBlocks) {
    const insecure = block.match(/"http:\/\/[^"]+"/g) || [];
    for (const hit of insecure) {
      fail(relative, `claims an unencrypted URL in structured data: ${hit} -- `
        + 'a http:// sameAs is a different URL to Google than its https:// twin');
    }
  }

  const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html);
  if (canonical) {
    selfUrlsChecked += 1;
    if (!canonical[1].startsWith(CANONICAL_HOST)) {
      fail(relative, `<link rel="canonical"> is not on ${CANONICAL_HOST}: "${canonical[1]}"`);
    }
  }
}

// One label per destination, per locale, in nav and footer.
//
// `developments.html` was reachable under four different Swedish names at
// once: "Nybyggnadsprojekt" from the nav, "Alla nybyggnadsprojekt" from the
// footer, and "Bostadsprojekt"/"Alla Bostadsprojekt" from the developments
// page, whose translations live in a second table that had drifted from
// strings.json. Every one of them rendered correctly, so nothing looked
// broken -- but a search engine reading the site sees one destination
// described four ways, and internal anchor text is part of how it decides
// what to call a page.
//
// Body CTAs are deliberately out of scope: "Explore Developments" is
// conversion copy and is allowed to read differently from a menu item. This
// checks navigation only, where one name is the whole point.
const NAV_DESTINATIONS = new Set([
  'developments.html', 'areas.html', 'guides.html', 'advisory.html',
  'contact.html', 'about.html', 'why-nueva.html', 'compare.html', 'referrals.html',
  'privacy-policy.html', 'legal-notice.html', 'cookie-policy.html'
  // The area guides stay out even though Areas is now a submenu: segment
  // pages name them by the sub-area they cover ("Elviria", "Marbella Öster")
  // from their own breadcrumb and footer, and that is a description of the
  // page doing the linking, not a second name for the guide.
]);
const navLabels = new Map(); // `${locale}|${target}` -> Map<label, firstFile>
let navLabelsChecked = 0;

for (const file of everyHtmlFile(dist)) {
  const relative = path.relative(dist, file);
  const locale = /^([a-z]{2})\//.exec(relative)?.[1] || 'en';
  const html = fs.readFileSync(file, 'utf8');

  // Match each region against its OWN closing tag. An alternation here lets
  // <nav> pair with the page's final </footer> and swallow the whole body,
  // which turned every prose link into a navigation link.
  const regions = [
    ...(html.match(/<nav\b[\s\S]*?<\/nav>/g) || []),
    ...(html.match(/<footer\b[\s\S]*?<\/footer>/g) || [])
  ];
  for (const region of regions) {
    for (const [, href, label] of region.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)) {
      // Local page targets only -- not anchors, assets or outbound links.
      if (!/^(?:\.\.\/)*[a-z0-9-]+\/?(?:[a-z0-9-]+)?\.html$/.test(href)) continue;
      // The site's own navigation set. Contextual cross-links are deliberately
      // excluded: a segment page linking to the Marbella guide under the label
      // "Elviria" is naming the sub-area it covers, not renaming the guide.
      if (!NAV_DESTINATIONS.has(href.replace(/^(?:\.\.\/)+/, '').replace(/^[a-z]{2}\//, ''))) continue;
      const target = href.replace(/^(?:\.\.\/)+/, '').replace(/^[a-z]{2}\//, '');
      // Compare the words, not the encoding: "Benahavís" and "Benahav&iacute;s"
      // are the same label written two ways and must not read as a conflict.
      const text = label.replace(/&amp;/g, '&').replace(/&iacute;/g, 'í')
        .replace(/&aacute;/g, 'á').replace(/&oacute;/g, 'ó').replace(/&uacute;/g, 'ú')
        .replace(/&eacute;/g, 'é').replace(/&ntilde;/g, 'ñ').replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ').trim();
      if (!text) continue;
      navLabelsChecked += 1;
      const key = `${locale}|${target}`;
      if (!navLabels.has(key)) navLabels.set(key, new Map());
      const seen = navLabels.get(key);
      if (!seen.has(text)) seen.set(text, relative);
    }
  }
}

for (const [key, seen] of navLabels) {
  if (seen.size < 2) continue;
  const [locale, target] = key.split('|');
  const shown = [...seen].map(([label, where]) => `"${label}" (${where})`).join(', ');
  fail(target, `is linked from nav or footer under ${seen.size} different names in `
    + `locale "${locale}": ${shown} -- pick one and translate it from a single key`);
}

// Every page in the sitemap must be reachable from the homepage.
//
// The seven segment pages -- the ones built specifically to catch search
// demand -- were linked from area pages and guides, but from no homepage, not
// from developments.html and not from areas.html. Search Console showed the
// result: three of them discovered but never crawled, and the Norwegian one
// reported as "URL is unknown to Google". Nothing was broken. The pages
// rendered, sat in the sitemap and simply were not found.
//
// A sitemap entry is a claim that a page matters. If nothing on the site
// links to it, the claim is not backed by the site's own structure.
const MAX_CLICK_DEPTH = 3;
let reachabilityChecked = 0;

function localLinkTargets(html, fromRelative) {
  // Locale pages carry <base href="../">, so a relative href resolves against
  // the site root, not the page's own folder. Resolving against the folder
  // turns "sv/about.html" into "sv/sv/about.html" -- a dead end that makes
  // every locale page look reachable when it is not, or unreachable when it
  // is. Read the base the page actually declares.
  const base = /<base[^>]+href="([^"]*)"/.exec(html)?.[1];
  const pageDir = path.posix.dirname(fromRelative) === '.' ? '' : `${path.posix.dirname(fromRelative)}/`;
  const dir = base ? path.posix.normalize(`${pageDir}${base}`).replace(/^\.\/?$/, '') : pageDir;
  const out = new Set();
  // Homepages are linked by their folder ("./", "sv/", "/"), not index.html,
  // which answers 301 -- so a link ending in "/" is a link to that folder's
  // index.html.
  for (const [, raw] of html.matchAll(/<a[^>]+href="((?:[^"#?:]+\.html|(?:\.|\/?(?:[a-z]{2}))?\/))(?:[#?][^"]*)?"/g)) {
    const href = raw.endsWith('/') ? `${raw}index.html` : raw;
    const resolved = href.startsWith('/')
      ? href.slice(1)
      : path.posix.normalize(`${dir}${dir && !dir.endsWith('/') ? '/' : ''}${href}`);
    if (!resolved.startsWith('..')) out.add(resolved);
  }
  return out;
}

{
  const sitemapPath = path.join(dist, 'sitemap.xml');
  if (fs.existsSync(sitemapPath)) {
    const sitemap = fs.readFileSync(sitemapPath, 'utf8');
    const submitted = new Set(
      [...sitemap.matchAll(/<loc>https:\/\/nuevaliving\.com\/([^<]*)<\/loc>/g)]
        .map(([, p]) => (p === '' || p.endsWith('/') ? `${p}index.html` : p))
    );

    const depth = new Map([['index.html', 0]]);
    let frontier = ['index.html'];
    while (frontier.length) {
      const next = [];
      for (const page of frontier) {
        const file = path.join(dist, page);
        if (!fs.existsSync(file)) continue;
        for (const target of localLinkTargets(fs.readFileSync(file, 'utf8'), page)) {
          if (depth.has(target)) continue;
          depth.set(target, depth.get(page) + 1);
          next.push(target);
        }
      }
      frontier = next;
    }

    const unreachable = [];
    const tooDeep = [];
    for (const page of submitted) {
      reachabilityChecked += 1;
      const d = depth.get(page);
      if (d === undefined) unreachable.push(page);
      else if (d > MAX_CLICK_DEPTH) tooDeep.push(`${page} (${d} clicks)`);
    }
    if (unreachable.length) {
      fail('sitemap.xml', `${unreachable.length} submitted page(s) cannot be reached from the `
        + `homepage by following links at all: ${unreachable.slice(0, 6).join(', ')}`
        + `${unreachable.length > 6 ? ', …' : ''}`);
    }
    if (tooDeep.length) {
      fail('sitemap.xml', `${tooDeep.length} submitted page(s) sit more than ${MAX_CLICK_DEPTH} `
        + `clicks from the homepage: ${tooDeep.slice(0, 6).join(', ')}`
        + `${tooDeep.length > 6 ? ', …' : ''}`);
    }
  }
}

// No page links a homepage as index.html. /index.html and /sv/index.html answer
// 301 to their folder, and until November 2026 every logo, breadcrumb and
// language switcher went through that redirect: 4,928 internal links pointing
// at a URL that is not the canonical. build_dist rewrites them to the folder.
{
  let viaRedirect = 0;
  const examples = [];
  for (const file of everyHtmlFile(dist)) {
    const hits = fs.readFileSync(file, 'utf8').match(/\shref="\/?(?:[a-z]{2}\/)?index\.html(?=["#?])/g);
    if (!hits) continue;
    viaRedirect += hits.length;
    if (examples.length < 3) examples.push(path.relative(dist, file));
  }
  if (viaRedirect) {
    fail('internal links', `${viaRedirect} link(s) point at index.html, which redirects to its folder: `
      + `${examples.join(', ')}`);
  }
}

const projectNames = new Set();
{
  const projectsDir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(projectsDir)) {
    for (const entry of fs.readdirSync(projectsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const projectFile = path.join(projectsDir, entry.name, 'project.json');
      if (!fs.existsSync(projectFile)) continue;
      const name = JSON.parse(fs.readFileSync(projectFile, 'utf8')).name;
      if (name) projectNames.add(name);
    }
  }
}

// User-visible text living in attributes, not between tags.
//
// Every earlier check here read text nodes, so placeholder, aria-label and
// title were invisible to all of them. The referrals form asked "Who are you
// introducing?" in English under a Swedish label, and 1,601 gallery buttons
// carried English aria-labels on nine locales -- none of it caught, because
// none of it is text on the page.
//
// A value that is byte-identical to the English page's is either untranslated
// or a proper noun. Proper nouns are the exception, so they are named.
const ATTR_LOCALES = ['es', 'fr', 'de', 'ru', 'ar', 'nl', 'pl', 'sv', 'no'];
// alt joined this list last: 2,258 image descriptions were still English on
// locale pages, spoken by screen readers and indexed by image search.
const TRANSLATABLE_ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
const ATTR_ALLOWED = /Nueva Living|Costa del Sol|you@email\.com|^\+34|WhatsApp|Instagram|Facebook|^https?:/;
let localeAttributesChecked = 0;

{
  const properNouns = new Set(['Sasan Raftari']);
  for (const file of everyHtmlFile(dist)) {
    const relative = path.relative(dist, file);
    if (!/^[a-z]{2}\//.test(relative)) continue;
    const locale = relative.slice(0, 2);
    if (!ATTR_LOCALES.includes(locale)) continue;
    const twin = path.join(dist, relative.slice(3));
    if (!fs.existsSync(twin)) continue;
    const localeHtml = fs.readFileSync(file, 'utf8');
    const englishHtml = fs.readFileSync(twin, 'utf8');
    for (const attribute of TRANSLATABLE_ATTRS) {
      const pattern = new RegExp(`${attribute}="([^"]{6,90})"`, 'g');
      const english = new Set([...englishHtml.matchAll(pattern)].map(([, v]) => v));
      for (const [, value] of localeHtml.matchAll(pattern)) {
        if (!english.has(value)) continue;
        if (ATTR_ALLOWED.test(value) || properNouns.has(value)) continue;
        // Two or more words of Latin script is the signal for a sentence
        // rather than a name; single words and project names pass.
        if (!/[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(value)) continue;
        // The page escapes an ampersand in a name ("Residences &amp; Villas"); the names are raw.
        if (projectNames.has(value) || projectNames.has(value.replace(/&amp;/g, '&'))) continue;
        localeAttributesChecked += 1;
        fail(relative, `${attribute}="${value}" is identical to the English page -- `
          + 'attribute text is never checked by the text-node passes above, so an '
          + 'untranslated one has no visible symptom');
      }
    }
  }
}

// The breadcrumb bar's offset must come from --nueva-header-h, never a number.
//
// It was written out three times -- 76px in the base rule, 66px under 640px,
// and var(--nueva-header-h) above 1121px -- while the fixed header is 59px
// tall below 1121px and 89px above it. Only the desktop pair matched, so the
// page background showed through between header and breadcrumb as a 17px
// strip on tablets and a 7px one on phones. Nothing was broken; two numbers
// that had to agree simply were not the same number.
let breadcrumbOffsetsChecked = 0;

for (const name of ['liora-pages.css', 'nueva-system.css']) {
  const file = path.join(root, 'assets', 'liora', name);
  if (!fs.existsSync(file)) continue;
  const css = fs.readFileSync(file, 'utf8');
  for (const [, body] of css.matchAll(/\.breadcrumb-bar\s*\{([^}]*)\}/g)) {
    const offset = /margin-top\s*:\s*([^;]+);/.exec(body);
    if (!offset) continue;
    breadcrumbOffsetsChecked += 1;
    if (!offset[1].includes('--nueva-header-h')) {
      fail(`assets/liora/${name}`, `.breadcrumb-bar sets margin-top: ${offset[1].trim()} -- `
        + 'it must read var(--nueva-header-h) so the offset cannot drift away from the '
        + 'height of the fixed header it is clearing');
    }
  }
}

// The Guides toggle is a <summary> and inherits nothing from `.mobile-menu a`,
// so its row height has to be stated with the links or it collapses to the
// line box: 22.8px on the homepage, 16px everywhere else. Both break WCAG
// 2.5.8's 24x24 target and both break the drawer's rhythm -- the row reads as
// a tighter gap rather than as a smaller button, which is how it was reported.
//
// The links' own 44px lived in the homepage's inline <style>, so every other
// page type had rows sized by line-height alone. It belongs in the shared
// sheet, and the two selectors belong in one rule so neither can drift.
let drawerRowHeights = 0;

{
  const file = path.join(root, 'assets', 'liora', 'nueva-system.css');
  if (fs.existsSync(file)) {
    // Strip comments first: the selector capture below reaches back to the
    // previous rule, so a comment above the rule lands inside it.
    const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const heights = new Map();
    for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const declared = /min-height\s*:\s*([^;]+);/.exec(body);
      if (!declared) continue;
      for (const selector of selectors.split(',').map((s2) => s2.trim())) {
        if (selector === '.mobile-menu a' || selector === '.mobile-menu .nav-dropdown-toggle') {
          heights.set(selector, declared[1].trim());
        }
      }
    }
    drawerRowHeights = heights.size;
    const link = heights.get('.mobile-menu a');
    const toggle = heights.get('.mobile-menu .nav-dropdown-toggle');
    if (!link || !toggle) {
      fail('assets/liora/nueva-system.css', 'the drawer row height is missing for '
        + `${!link ? '.mobile-menu a' : '.mobile-menu .nav-dropdown-toggle'} -- without it the `
        + 'row collapses to its line box, under the 24px WCAG 2.5.8 target');
    } else if (link !== toggle) {
      fail('assets/liora/nueva-system.css', `.mobile-menu a is ${link} tall but the Guides `
        + `toggle is ${toggle} -- the drawer's rhythm breaks at that row`);
    }
  }
}

// Every find/replace entry must carry all nine locales.
//
// footer_page_translations_group_c.mjs was written when the site had five
// languages and never extended: all 33 of its entries covered es, fr, de, ru
// and ar and none covered nl, pl, sv or no. The off-plan versus resale guide
// was a third English in those four languages -- rendered perfectly, in the
// wrong language, which is why every earlier pass over "missing translations"
// walked straight past it.
//
// Read the modules rather than the built pages: a table that is missing a
// locale is the cause, and the page is only where it shows.
const ENTRY_LOCALES = ['es', 'fr', 'de', 'ru', 'ar', 'nl', 'pl', 'sv', 'no'];
let entityPagesChecked = 0;

// Every indexable page says who publishes it, in its own language.
//
// The organisation schema -- name, address, geo, sameAs, founders -- lived on
// the English pages alone. Nine language versions carried a WebPage and a
// BreadcrumbList and nothing identifying the company, so to a crawler
// arriving in Spanish or German the site asserted no entity at all. That is
// the signal that separates this company from the similarly named one that
// currently owns the brand query.
//
// The description is checked for being translated, not merely present: a
// schema description is read as text, and an English sentence inside Swedish
// structured data is an assertion in the wrong language.
{
  const distRoot = path.join(root, 'dist');
  if (fs.existsSync(distRoot)) {
    const missing = [];
    const englishText = [];
    const enDescription = /"description":\s*"([^"]{40,})"/;
    const readOrg = (file) => {
      const html = fs.readFileSync(file, 'utf8');
      if (/name="robots"\s+content="[^"]*noindex/.test(html)) return undefined;
      const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
      for (const [, raw] of blocks) {
        let parsed;
        try { parsed = JSON.parse(raw); } catch { continue; }
        const nodes = Array.isArray(parsed) ? parsed : (parsed['@graph'] || [parsed]);
        for (const node of nodes) {
          if (node && (node['@type'] === 'Organization' || node['@type'] === 'RealEstateAgent')) return node;
        }
      }
      return null;
    };
    for (const locale of ENTRY_LOCALES) {
      const dir = path.join(distRoot, locale);
      if (!fs.existsSync(dir)) continue;
      const english = new Map();
      for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.html'))) {
        const node = readOrg(path.join(dir, file));
        if (node === undefined) continue;
        entityPagesChecked += 1;
        if (!node) { missing.push(`${locale}/${file}`); continue; }
        const englishNode = readOrg(path.join(distRoot, file));
        // The slogan joined description here after shipping in English on all
        // nine languages: five separate places build this node, and only four
        // of them were given the translated line. Presence was checked, sameness
        // was not, so nothing failed.
        for (const field of ['description', 'slogan']) {
          if (englishNode && englishNode[field] && node[field] === englishNode[field]) {
            englishText.push(`${locale}/${file} (${field})`);
          }
        }
      }
    }
    if (missing.length) {
      fail('dist', `${missing.length} indexable locale page(s) carry no organisation schema: `
        + `${missing.slice(0, 4).join(', ')}`
        + `${missing.length > 4 ? `, …and ${missing.length - 4} more` : ''}.`);
    }
    if (englishText.length) {
      fail('dist', `${englishText.length} page(s) assert part of the organisation schema in English `
        + `inside another language: ${englishText.slice(0, 4).join(', ')}`
        + `${englishText.length > 4 ? `, …and ${englishText.length - 4} more` : ''}.`);
    }
  }
}

// Every translation entry, loaded once for the checks that reason about the
// table as a whole rather than about a built page.
//
// This read the footer set alone, which is one of eleven places entries are
// authored -- so the one-translation-per-string check below was blind to the
// other ten. It cost: the sentence defining off-plan was authored three times,
// and two of those told a Swedish, Norwegian and Polish reader that off-plan
// means the building is under construction, which is the other filter.
const ENTRY_MODULES = [
  'footer_page_translations', 'area_faq_translations', 'area_subarea_translations',
  'guide_abroad_translations', 'guide_habeno_translations', 'guide_netherlands_translations', 'guide_sweden_translations', 'guide_norway_translations', 'guide_prices_translations', 'guide_card_translations', 'segment_page_translations',
  'segment_page_translations_clusters', 'segment_page_translations_villas', 'developments_page_translations',
  'card_chrome_translations', 'static_page_translations', 'editorial_alt_translations',
  'image_alt_translations', 'unit_floor_translations',
];
const allEntries = [];
for (const name of ENTRY_MODULES) {
  const file = path.join(root, 'scripts', 'lib', `${name}.mjs`);
  if (!fs.existsSync(file)) continue;
  const loaded = await import(pathToFileURL(file).href);
  for (const value of Object.values(loaded)) {
    if (!Array.isArray(value)) continue;
    for (const entry of value) {
      if (entry && typeof entry === 'object' && typeof entry.find === 'string') {
        allEntries.push({ ...entry, source: `scripts/lib/${name}.mjs` });
      }
    }
  }
}

let areaNamesChecked = 0;

// One spelling of an area's name per page.
//
// The Swedish area page called the place "Mijas och Fuengirola" thirteen times
// and "Mijas & Fuengirola" eleven times, because the locale overlay translated
// some strings and left the ampersand standing in others -- the hero title,
// the section heading, the German page title. Nothing failed: each string was
// internally fine, and the untranslated-fragment check could not see it
// because the surrounding sentence WAS translated.
//
// The English form is allowed inside a form control value, which is the key
// the CRM stores rather than anything a reader sees.
{
  const distRoot = path.join(root, 'dist');
  const areasFile = path.join(root, 'content', 'nueva-areas.json');
  const offenders = [];
  if (fs.existsSync(distRoot) && fs.existsSync(areasFile)) {
    const areaData = JSON.parse(fs.readFileSync(areasFile, 'utf8'));
    for (const area of areaData) {
      const englishName = area.name;
      if (!/[&]/.test(englishName)) continue;   // only names with a conjunction can diverge
      const escaped = englishName.replace(/&/g, '&amp;');
      for (const [locale, overlay] of Object.entries(area.i18n || {})) {
        const localName = overlay.name;
        if (!localName || localName === englishName) continue;
        const file = path.join(distRoot, locale, path.basename(area.output));
        if (!fs.existsSync(file)) continue;
        areaNamesChecked += 1;
        // Strip form controls: their value is the CRM key, not reader-facing.
        const html = fs.readFileSync(file, 'utf8').replace(/<option[^>]*>/g, ' ');
        const strays = (html.match(new RegExp(escaped.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
        if (strays) offenders.push(`${locale}/${path.basename(area.output)} ("${englishName}" x${strays}, page otherwise says "${localName}")`);
      }
    }
  }
  if (offenders.length) {
    fail('dist', `${offenders.length} page(s) spell an area name two different ways: `
      + `${offenders.slice(0, 4).join(', ')}`
      + `${offenders.length > 4 ? `, …and ${offenders.length - 4} more` : ''}.`);
  }
}

// Two tables translate a floor label, and localizedUnitFloor tries UNIT_FLOORS
// first. A key present in both means the whole-string table silently shadows
// the parts table, and the same English floor renders as two different strings
// depending on which project a visitor is looking at -- "Primera planta" on one,
// "Planta primera" on another. UNIT_FLOORS is for multi-part labels the parts
// table cannot assemble; anything it can assemble belongs to it alone.
{
  const shadowed = Object.keys(UNIT_FLOORS).filter((key) => FLOOR_PARTS[key.toLowerCase()]);
  if (shadowed.length) {
    fail('scripts/lib/unit_floor_translations.mjs',
      `${shadowed.length} key(s) shadow FLOOR_PARTS and must be removed from UNIT_FLOORS: `
      + `${shadowed.slice(0, 6).join(', ')}.`);
  }
}

// Two ways a separator goes wrong in the rendered page.
//
// A [label, detail] highlight used to reach the template as an array, and
// String(array) printed a comma nobody wrote: "Glazing,Anodised aluminium".
// The signature is a letter, a comma and an immediate capital -- no space.
//
// Arabic writes its comma as U+060C. The unit floor separator came from the
// English source, so two labels carried a Latin comma into a page that uses
// the Arabic one 4,000 times over.
{
  const offenders = [];
  const distLocales = ['', ...fs.readdirSync(dist, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^[a-z]{2}$/.test(e.name)).map((e) => e.name)];
  for (const locale of distLocales) {
    const dir = path.join(dist, locale);
    for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.html'))) {
      const html = fs.readFileSync(path.join(dir, name), 'utf8');
      const glued = html.match(/<li>[^<]*\p{L},\p{Lu}[^<]*/u);
      if (glued) offenders.push(`${locale || 'en'}/${name}: "${glued[0].slice(4, 44)}"`);
      if (locale === 'ar') {
        const latin = html.match(/[\u0600-\u06FF]\s*,\s*[\u0600-\u06FF]/u);
        if (latin) offenders.push(`ar/${name}: Latin comma in "${latin[0]}"`);
      }
    }
  }
  if (offenders.length) {
    fail('dist', `${offenders.length} page(s) print a separator the language did not ask for: `
      + `${offenders.slice(0, 4).join('; ')}.`);
  }
}

let consentChecked = 0;

// Consent Mode defaults are written before the tag loader, and every page
// carries the banner.
//
// GA4 and the tag container used to load unconditionally, which is an LSSI
// problem in Spain and costs ads personalisation and remarketing in the EEA.
// The order is the part that silently breaks: a default written after the
// container has started is a default that arrived too late.
//
// Accept and reject are checked for the same button class, because a reject
// button that is quieter than accept is what regulators have ruled is not a
// free choice, and that is exactly the kind of thing a later styling tweak
// takes away without anyone noticing.
{
  const offenders = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== 'assets') walk(full); continue; }
      if (!entry.name.endsWith('.html')) continue;
      const html = fs.readFileSync(full, 'utf8');
      if (!/googletagmanager\.com\/gtm\.js/.test(html)) continue;
      consentChecked += 1;
      const where = path.relative(dist, full);
      const dflt = html.indexOf("gtag('consent', 'default'");
      const start = html.indexOf("'gtm.start'");
      const loader = html.indexOf('gtm.js?id=');
      if (dflt < 0) { offenders.push(`${where}: no consent default`); continue; }
      if (!(dflt < start && start < loader)) {
        offenders.push(`${where}: consent default is not before the tag loader`);
        continue;
      }
      if (!/data-consent-banner/.test(html)) { offenders.push(`${where}: no consent banner`); continue; }
      const accept = /class="([^"]*)"[^>]*data-consent-action="accept"/.exec(html)?.[1] || '';
      const reject = /class="([^"]*)"[^>]*data-consent-action="reject"/.exec(html)?.[1] || '';
      if (!accept || !reject) { offenders.push(`${where}: banner is missing accept or reject`); continue; }
      if (!accept.includes('nueva-consent-button') || !reject.includes('nueva-consent-button')) {
        offenders.push(`${where}: accept and reject do not share the button class`);
      }
    }
  };
  if (fs.existsSync(dist)) walk(dist);
  if (offenders.length) {
    fail('dist', `${offenders.length} page(s) load Google tags without working consent: `
      + `${offenders.slice(0, 3).join('; ')}.`);
  }
}

let cardPriceChecked = 0;

// The card's "From" label only belongs in front of a figure. A villa quoted on
// request rendered "From Price on request", because the label was printed
// unconditionally alongside whatever the price string happened to be.
{
  const PRICE_BLOCK = /<div class="dev-price">([\s\S]{0,400}?)<\/div>/g;
  const offenders = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== 'assets') walk(full); continue; }
      if (!entry.name.endsWith('.html')) continue;
      const html = fs.readFileSync(full, 'utf8');
      for (const m of html.matchAll(PRICE_BLOCK)) {
        const block = m[1];
        if (!block.includes('dev-price-label')) continue;
        const amount = /<span class="dev-price-amount">([^<]*)</.exec(block)?.[1] || '';
        cardPriceChecked += 1;
        if (!/\d/.test(amount)) {
          offenders.push(`${path.relative(dist, full)}: "${amount.slice(0, 30)}"`);
        }
      }
    }
  };
  if (fs.existsSync(dist)) walk(dist);
  if (offenders.length) {
    fail('dist', `${offenders.length} card(s) print the "from" label in front of something `
      + `that is not a figure: ${[...new Set(offenders)].slice(0, 3).join('; ')}.`);
  }
}

let overlayPriceChecked = 0;

// One spelling of a price per language. A project overlay may pre-format its
// own prices, and whatever it leaves alone is rendered by PRICE_FORMAT in
// build_property_pages.mjs, so a project that writes "470 250 EUR" while the
// formatter writes "470 250 €" puts both on the same page. Twenty-four of the
// thirty-six projects did, and some carried English grouping ("€470,250") or a
// non-breaking space into a translated page. Nothing fails when they diverge:
// each string is valid on its own, and only a reader comparing two rows sees it.
{
  const SHAPES = {
    es: /^\d{1,3}(?:\.\d{3})*\s€$/,
    fr: /^\d{1,3}(?:\s\d{3})*\s€$/,
    de: /^\d{1,3}(?:\.\d{3})*\s€$/,
    ru: /^\d{1,3}(?:\s\d{3})*\s€$/,
    ar: /^\d{1,3}(?:,\d{3})*\s€$/,
    nl: /^€\s\d{1,3}(?:\.\d{3})*$/,
    pl: /^\d{1,3}(?:\s\d{3})*\s€$/,
    sv: /^\d{1,3}(?:\s\d{3})*\s€$/,
    no: /^\d{1,3}(?:\s\d{3})*\s€$/
  };
  // A price is a grouped number next to a currency token, however the project
  // spelled either half. Groups are exactly three digits, so the comma in
  // "reservering van EUR 10.000, 30% plus btw" ends the number rather than
  // joining it.
  const NUM = String.raw`\d{1,3}(?:[.,\u00a0\u202f ]\d{3})+|\d{4,}`;
  const CUR = String.raw`EUR|€|يورو|евро`;
  const FIND = new RegExp(`(?:(?:${CUR})[\u00a0\u202f ]*(?:${NUM})|(?:${NUM})[\u00a0\u202f ]*(?:${CUR}))`, 'g');
  const offenders = [];
  const walk = (value, locale, file, path) => {
    if (typeof value === 'string') {
      for (const hit of value.match(FIND) || []) {
        const digits = hit.replace(/\D/g, '');
        if (digits.length < 4) continue;
        overlayPriceChecked += 1;
        if (!SHAPES[locale].test(hit.trim())) {
          offenders.push(`${file} [${locale}] ${path}: "${hit.trim()}"`);
        }
      }
      return;
    }
    if (Array.isArray(value)) { value.forEach((item, i) => walk(item, locale, file, `${path}[${i}]`)); return; }
    if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) walk(item, locale, file, path ? `${path}.${key}` : key);
    }
  };
  const dir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(dir)) {
    for (const entry of fs.readdirSync(dir)) {
      const file = path.join(dir, entry, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const [locale, overlay] of Object.entries(project.i18n || {})) {
        if (!SHAPES[locale]) continue;
        walk(overlay, locale, entry, '');
      }
    }
  }
  // The same tax, one word per language. Swedish carried three across projects
  // -- "moms", "skatt" and the English "VAT" -- and Dutch, Norwegian and Arabic
  // each carried the English word next to their own, because "+ VAT" sits at
  // the end of a price string that otherwise looked correctly translated.
  const TAX_WORD = { es: 'IVA', fr: 'TVA', de: 'MwSt.', ru: 'НДС',
    ar: 'ضريبة القيمة المضافة', nl: 'btw', pl: 'VAT', sv: 'IVA', no: 'mva' };
  const ANY_TAX = /^(VAT|IVA|TVA|MwSt\.?|НДС|btw|moms|mva|skatt|ضريبة)[.,]?$/;
  const TAX_AFTER = /(?:€|\d|%)[   ]*\+[   ]*(\S+)/g;
  // The "+ VAT" shape above only reads the token that follows a plus sign, so
  // "excluding IVA" written into a Dutch overlay named the Spanish tax with no
  // visible symptom. Read every standalone tax token instead, wherever in the
  // sentence it sits.
  const TAX_ANYWHERE = /(?<![\p{L}\p{N}])(VAT|IVA|TVA|MwSt\.?|НДС|btw|moms|mva|skatt|ضريبة)(?![\p{L}\p{N}])/gu;
  const taxOffenders = [];
  const walkTax = (value, locale, file, path) => {
    if (typeof value === 'string') {
      const seen = new Set();
      for (const m of value.matchAll(TAX_ANYWHERE)) {
        const word = m[1];
        const want = TAX_WORD[locale];
        const bare = word.replace(/[.,]$/, '');
        if (bare === want.replace(/\.$/, '') || want.startsWith(bare)) continue;
        // The site's own convention is to name the Spanish tax and gloss it,
        // "plus IVA (VAT)". Either order is fine; what is never fine is the
        // foreign word standing alone, which is how "excluding IVA" reached a
        // Dutch overlay with no visible symptom.
        const around = value.slice(Math.max(0, m.index - want.length - 4),
          m.index + word.length + want.length + 4);
        if (around.includes(want) || (locale === 'ar' && around.includes('ضريبة'))) continue;
        // Swedish names the tax IVA and glosses it once as "spansk moms", so
        // that a reader who knows only the Swedish 25% does not take it for that.
        if (locale === 'sv' && /spansk $/.test(value.slice(0, m.index))) continue;
        if (seen.has(bare)) continue;
        seen.add(bare);
        taxOffenders.push(`${file} [${locale}] ${path}: "${word}" should be "${want}"`);
      }
      for (const m of value.matchAll(TAX_AFTER)) {
        const word = m[1];
        if (!ANY_TAX.test(word)) continue;
        const want = TAX_WORD[locale];
        const bare = word.replace(/[.,]$/, '');
        if (bare !== want.replace(/\.$/, '') && !want.startsWith(bare)) {
          taxOffenders.push(`${file} [${locale}] ${path}: "+ ${word}" should be "+ ${want}"`);
        }
      }
      return;
    }
    if (Array.isArray(value)) { value.forEach((item, i) => walkTax(item, locale, file, `${path}[${i}]`)); return; }
    if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) walkTax(item, locale, file, path ? `${path}.${key}` : key);
    }
  };
  if (fs.existsSync(dir)) {
    for (const entry of fs.readdirSync(dir)) {
      const file = path.join(dir, entry, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const [locale, overlay] of Object.entries(project.i18n || {})) {
        if (!TAX_WORD[locale]) continue;
        walkTax(overlay, locale, entry, '');
      }
    }
  }
  if (taxOffenders.length) {
    fail('content/liora-projects', `${taxOffenders.length} overlay price(s) name the tax in `
      + `another language: ${taxOffenders.slice(0, 3).join('; ')}.`);
  }
  // The overlays above are not the only place the tax is written: the guide,
  // advisory and segment pages take their Norwegian and Swedish from shared
  // translation tables, where Norwegian carried the Swedish "moms" for "mva"
  // with nothing to flag it. Read the built pages themselves.
  const WRONG_TAX_WORD = { no: /(?<![\p{L}\p{N}])moms(?![\p{L}\p{N}])/iu,
    sv: /(?<!spansk )(?<![\p{L}\p{N}])moms(?![\p{L}\p{N}])/iu };
  const pageTaxOffenders = [];
  for (const [locale, wrong] of Object.entries(WRONG_TAX_WORD)) {
    const localeDir = path.join(root, locale);
    if (!fs.existsSync(localeDir)) continue;
    for (const name of fs.readdirSync(localeDir)) {
      if (!name.endsWith('.html')) continue;
      const text = fs.readFileSync(path.join(localeDir, name), 'utf8')
        .replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');
      if (wrong.test(text)) pageTaxOffenders.push(`${locale}/${name}`);
    }
  }
  if (pageTaxOffenders.length) {
    fail('locale pages', `${pageTaxOffenders.length} page(s) name the tax with another `
      + `language's word ("moms" in Norwegian, bare "moms" in Swedish): ${pageTaxOffenders.slice(0, 3).join(', ')}.`);
  }
  if (offenders.length) {
    fail('content/liora-projects', `${offenders.length} overlay price(s) do not match their `
      + `language's one spelling: ${offenders.slice(0, 3).join('; ')}.`);
  }
}

let localePriceChecked = 0;

// No English price on a translated page. The cards are generated in English
// and the locale pages clone them, so "€3,990,000" printed beside a translated
// "From" label on every developments, area, segment and home page, and the
// homepage budget dropdown carried five more. The symbol-first, comma-grouped
// shape is English by construction, so finding one anywhere in a locale page's
// markup outside <script> is enough to fail.
{
  const ENGLISH_PRICE = /€\s?\d{1,3}(?:,\d{3})+/g;
  const offenders = [];
  const walk = (dir, locale) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(full, locale); continue; }
      if (!entry.name.endsWith('.html')) continue;
      const html = fs.readFileSync(full, 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
      localePriceChecked += 1;
      const hits = html.match(ENGLISH_PRICE);
      if (hits) offenders.push(`${path.relative(dist, full)}: ${hits.length} × "${hits[0]}"`);
    }
  };
  const locales = ['es', 'fr', 'de', 'ru', 'ar', 'nl', 'pl', 'sv', 'no'];
  for (const locale of locales) {
    const dir = path.join(dist, locale);
    if (fs.existsSync(dir)) walk(dir, locale);
  }
  if (offenders.length) {
    fail('dist', `${offenders.length} translated page(s) print a price in English formatting: `
      + `${offenders.slice(0, 3).join('; ')}.`);
  }
}

let sizeLabelChecked = 0;

// One word per measurement inside a project. A unit size reads "122.74 sqm
// built, 45.75 sqm terrace", and each project overlay translates those labels
// itself, so one row can say "byggyta" while the row under it says "boyta" --
// three different words for "built" appeared in one Swedish, Dutch and Polish
// table. The site-wide "one translation per English string" check misses it,
// because the surrounding figures make every string unique.
{
  const SEG = /^([\d.,]+)\s*(?:sqm|m²)\s+(.+)$/i;
  const offenders = [];
  const dir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(dir)) {
    for (const entry of fs.readdirSync(dir)) {
      const file = path.join(dir, entry, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      const english = (project.availability?.units || []).map((unit) => String(unit.size || ''));
      for (const [locale, overlay] of Object.entries(project.i18n || {})) {
        const rows = overlay.availability?.units || [];
        const seen = new Map();
        rows.forEach((unit, index) => {
          const source = english[index];
          if (!source) return;
          // Split on a comma FOLLOWED BY A SPACE: the translated figures use a
          // decimal comma ("122,74 m²"), so a bare comma split cuts every number
          // in half and the two sides stop lining up.
          const from = source.split(/,\s+/);
          const to = String(unit.size || '').split(/,\s+/);
          if (from.length !== to.length) return;
          from.forEach((segment, i) => {
            const a = SEG.exec(segment.trim());
            const b = /^([\d.,]+)\s*(?:sqm|m²|м²|م²)\s+(.+)$/.exec(to[i].trim());
            if (!a || !b) return;
            sizeLabelChecked += 1;
            const label = a[2].toLowerCase();
            const word = b[2].trim();
            const key = `${locale}|${label}`;
            if (!seen.has(key)) seen.set(key, word);
            else if (seen.get(key) !== word) {
              offenders.push(`${entry} [${locale}] "${label}" is both "${seen.get(key)}" and "${word}"`);
            }
          });
        });
      }
    }
  }
  if (offenders.length) {
    fail('content/liora-projects', `${offenders.length} unit size label(s) are translated two ways `
      + `inside one project: ${[...new Set(offenders)].slice(0, 3).join('; ')}.`);
  }
}

let cardFilterChecked = 0;

// Every project card must be reachable from the developments filter. The card
// carries data-area, data-property-types and data-status, and the filter
// matches them against its own <option> values, so a project typed "duplex"
// -- a word the filter has no option for -- simply never came back from a
// property-type search. Nothing looks broken: the card is on the page, it just
// vanishes the moment anyone filters.
{
  const options = (html, name) => {
    const block = new RegExp(`<select data-filter-select="${name}">[\\s\\S]*?</select>`).exec(html);
    if (!block) return null;
    return new Set([...block[0].matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]).filter(Boolean));
  };
  const file = path.join(dist, 'developments.html');
  if (fs.existsSync(file)) {
    const html = fs.readFileSync(file, 'utf8');
    const areas = options(html, 'area');
    const types = options(html, 'propertyType');
    const statuses = options(html, 'status');
    const offenders = [];
    if (!areas || !types || !statuses) {
      fail('dist/developments.html', 'the filter selects could not be read, so the cards cannot be checked against them.');
    } else {
      for (const card of html.matchAll(/<article class="project-card[^>]*>/g)) {
        const tag = card[0];
        const get = (name) => (new RegExp(`${name}="([^"]*)"`).exec(tag) || [])[1];
        const id = get('id') || get('data-title') || '?';
        if (!/data-project-card/.test(tag)) continue;
        cardFilterChecked += 1;
        const area = get('data-area');
        const status = get('data-status');
        const list = (get('data-property-types') || '').split('|').filter(Boolean);
        const missing = [];
        if (area && !areas.has(area)) missing.push(`area "${area}"`);
        if (status && !statuses.has(status)) missing.push(`status "${status}"`);
        for (const value of list) if (!types.has(value)) missing.push(`type "${value}"`);
        if (missing.length) offenders.push(`${id}: ${missing.join(', ')} not offered by the filter`);
      }
    }
    if (offenders.length) {
      fail('dist/developments.html', `${offenders.length} project card(s) cannot be found through the `
        + `filter: ${offenders.slice(0, 3).join('; ')}.`);
    }
  }
}

let filterPillChecked = 0;

// The reverse of the check above: every tag button on the developments filter
// has to bring back at least one card. The buttons were written once, against a
// tag vocabulary the projects then drifted away from -- "Sea View" against the
// "Sea Views" every project carries, "Golf Living" against "Golf" -- and 13 of
// 38 buttons returned an empty page while the tags people actually use (Wellness
// on 57 projects, Sea Views on 39) had no button at all. A button that finds
// nothing looks like a site with nothing to show.
{
  const file = path.join(dist, 'developments.html');
  if (fs.existsSync(file)) {
    const html = fs.readFileSync(file, 'utf8');
    const decode = (value) => value.replace(/&amp;/g, '&').replace(/&aacute;/g, '\u00e1').replace(/&quot;/g, '"');
    const normalise = (value) => decode(value).toLowerCase().replace(/&/g, 'and').replace(/\s+/g, ' ').trim();
    const tokenSets = [];
    for (const card of html.matchAll(/<article class="project-card[^>]*>/g)) {
      const tag = card[0];
      if (!/data-project-card/.test(tag)) continue;
      const tokens = new Set();
      for (const name of ['data-tags', 'data-lifestyle', 'data-architecture', 'data-location', 'data-investment', 'data-practical', 'data-title']) {
        const value = (new RegExp(`${name}="([^"]*)"`).exec(tag) || [])[1] || '';
        for (const item of value.split('|')) if (item.trim()) tokens.add(normalise(item));
      }
      tokenSets.push(tokens);
    }
    const dead = [];
    for (const pill of html.matchAll(/<button class="filter-pill"[^>]*data-filter="([^"]*)"/g)) {
      filterPillChecked += 1;
      const label = decode(pill[1]);
      if (!tokenSets.some((tokens) => tokens.has(normalise(label)))) dead.push(label);
    }
    if (tokenSets.length && dead.length) {
      fail('dist/developments.html', `${dead.length} filter button(s) match no project card: ${dead.slice(0, 6).join(', ')}.`);
    }
  }
}

let runtimeStringChecked = 0;

// The strings the browser writes cover every locale the build does.
//
// nueva-shortlist.js carries its own table, because the shortlist drawer is
// assembled at runtime from localStorage and never passes through the build.
// It was written when the site had six languages and stayed at six while four
// more were added, so a Swedish visitor got an English "Save Project" on a
// fully Swedish page. Its LOCALE_DIRS list had the same gap, which is worse:
// every link the drawer wrote dropped the reader onto the English page.
{
  const SCRIPTS = ['assets/liora/nueva-shortlist.js', 'assets/liora/liora-compare.js'];
  const wanted = ['en', ...ATTR_LOCALES];
  const prefixes = ATTR_LOCALES;
  for (const rel of SCRIPTS) {
    const file = path.join(root, rel);
    if (!fs.existsSync(file)) continue;
    const src = fs.readFileSync(file, 'utf8');
    const dirs = /const LOCALE_DIRS = \[([^\]]*)\]/.exec(src);
    if (dirs) {
      runtimeStringChecked += 1;
      const listed = [...dirs[1].matchAll(/'([a-z]{2})'/g)].map((m) => m[1]);
      const missing = prefixes.filter((code) => !listed.includes(code));
      if (missing.length) {
        fail(rel, `LOCALE_DIRS omits ${missing.join(', ')}, so every link this script writes on `
          + `those pages resolves to the English one.`);
      }
    }
    const table = /const STRINGS = \{[\s\S]*?\n  \};/.exec(src);
    if (!table) continue;
    const gaps = [];
    for (const entry of table[0].matchAll(/\n\s{4}(\w+):\s*\{/g)) {
      const start = entry.index + entry[0].length - 1;
      let depth = 0, i = start, quote = null, end = start;
      for (; i < table[0].length; i += 1) {
        const ch = table[0][i];
        if (quote) { if (ch === '\\') i += 1; else if (ch === quote) quote = null; continue; }
        if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '{') depth += 1;
        else if (ch === '}') { depth -= 1; if (!depth) { end = i; break; } }
      }
      const body = table[0].slice(start, end);
      runtimeStringChecked += 1;
      const absent = wanted.filter((code) => !new RegExp(`[{,]\\s*${code}:`).test(body));
      if (absent.length) gaps.push(`${entry[1]} (${absent.join(', ')})`);
    }
    if (gaps.length) {
      fail(rel, `${gaps.length} runtime string(s) have no text in every locale the site builds, so `
        + `those readers get English inside an otherwise translated page: ${gaps.slice(0, 3).join('; ')}.`);
    }
  }
}

let runtimeLabelChecked = 0;

// A string the script writes into the page, still in English in a locale build.
//
// Every guard above reads the markup, and the markup is right until the browser
// touches it. Two labels lived in that blind spot in all nine languages, both
// in the since-retired cinematic viewer: the scene dots' aria-label, built as
// 'Scene ' + (i + 1), which was the only accessible name those buttons had;
// and 'Replay', the viewing pill's third state, passed as an argument while
// its siblings 'Guided' and 'Manual' two lines away were translated properly.
//
// The first version of this check tried to recognise a label by its shape --
// at least ten letters, at least two words -- andfiltered away all four
// literals it found, reporting zero checks and passing everything. So it reads
// position instead: the English homepage links nueva-homepage.js while each
// locale inlines that same body, the code is identical (the skeleton check
// above enforces that), and so literal N corresponds to literal N. A quoted
// literal that is byte-identical to the English one was never translated.
//
// Taking only quoted literals is what makes this work without heuristics --
// project.name is an expression, not a literal, and never enters the list.
// If the page gains a function of its own that sets a label from an argument,
// add its call pattern to WRITES.
{
  const WRITES = new RegExp(
    '(?:'
    + '\\.(?:textContent|innerText|innerHTML)\\s*=\\s*'
    + '|setAttribute\\(\\s*[\'"](?:aria-label|aria-valuetext|title|placeholder|alt)[\'"]\\s*,\\s*'
    + ')(`(?:[^`\\\\]|\\\\.)*`|\'(?:[^\'\\\\\\n]|\\\\.)*\'|"(?:[^"\\\\\\n]|\\\\.)*")',
    'g');

  // Identity with English is correct for some words in some languages.
  // Compared against the trimmed words, so no surrounding space here.
  const SHARED_WITH_ENGLISH = {
    no: new Set(['Scene']),   // 'Scene' is the Norwegian word
  };

  const literals = (code) => [...code.matchAll(WRITES)].map((match) => match[1]);
  const inlineScripts = (html) => [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    .map((match) => match[1]).join('\n');
  // The fixed text of a literal: template holes carry per-project values, and
  // an innerHTML template carries tags that are code, not copy.
  const words = (literal) => literal.slice(1, -1)
    .split(/\$\{[^}]*\}/)
    .map((piece) => piece.replace(/<[^>]*>/g, ' ').replace(/\\(.)/g, '$1'))
    .filter((piece) => /[A-Za-z]{3}/.test(piece))
    .map((piece) => piece.trim())
    .filter(Boolean);

  const englishFile = path.join(dist, 'assets', 'liora', 'nueva-homepage.js');
  if (fs.existsSync(englishFile)) {
    const english = literals(fs.readFileSync(englishFile, 'utf8'));
    for (const locale of ATTR_LOCALES) {
      const file = path.join(dist, locale, 'index.html');
      if (!fs.existsSync(file)) continue;
      const here = literals(inlineScripts(fs.readFileSync(file, 'utf8')));
      if (here.length !== english.length) {
        fail(`${locale}/index.html`, `the inlined homepage script writes ${here.length} literal(s) into `
          + `the page where the English build writes ${english.length}, so they cannot be compared `
          + `position by position -- the two builds have drifted apart.`);
        continue;
      }
      const shared = SHARED_WITH_ENGLISH[locale] || new Set();
      const leaks = [];
      english.forEach((source, index) => {
        const sourceWords = words(source);
        if (!sourceWords.length) return;
        runtimeLabelChecked += 1;
        if (here[index] !== source) return;
        if (sourceWords.every((word) => shared.has(word) || ATTR_ALLOWED.test(word))) return;
        leaks.push(sourceWords.join(' '));
      });
      if (leaks.length) {
        fail(`${locale}/index.html`, `${leaks.length} label(s) written into the page by script are still `
          + `the English build's own words, so the reader sees English as soon as the script runs: `
          + `${leaks.slice(0, 3).map((text) => `"${text}"`).join('; ')}.`);
      }
    }
  }
}

let fragmentLinkChecked = 0;

// A page with <base> has no bare fragment links.
//
// Every locale page emits <base href="../"> so its hundreds of relative paths
// resolve one directory deeper. A fragment-only href is resolved against that
// base too, not against the document, so href="#availability" on
// /sv/property-x.html points at the site root: the button leaves the page and
// lands on the homepage. It is the spec, it is invisible in the markup, and
// it hit every in-page link on all nine locales at once -- the section nav,
// the hero buttons and the skip link. English emits no base tag and is fine,
// which is why it survived so long.
{
  const offenders = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== 'assets') walk(full); continue; }
      if (!entry.name.endsWith('.html')) continue;
      const html = fs.readFileSync(full, 'utf8');
      if (!/<base\s+href=/.test(html)) continue;
      fragmentLinkChecked += 1;
      const bare = [...html.matchAll(/<a\b[^>]*\bhref="#([A-Za-z][\w-]*)"/g)].map((m) => m[1]);
      if (bare.length) {
        offenders.push(`${path.relative(dist, full)} (${[...new Set(bare)].slice(0, 3).join(', ')})`);
      }
    }
  };
  if (fs.existsSync(dist)) walk(dist);
  if (offenders.length) {
    fail('dist', `${offenders.length} page(s) with a <base> tag still link to a bare fragment, which `
      + `resolves against the base and sends the visitor to the site root instead of down the page: `
      + `${offenders.slice(0, 3).join('; ')}.`);
  }
}

let priceRangeChecked = 0;

// The price slider's bounds have to bracket the cards it filters. The ceiling
// was authored once at 2,500,000 and then stayed there while projects were
// added above and below it, so the top handle read "EUR 2.5M+" over a set
// reaching 14.6M and the floor sat 195,000 above the cheapest project. Neither
// end fails visibly: the slider still slides, and at rest both ends are
// treated as unbounded, so nothing looks wrong until someone drags a handle.
{
  const FIELD = /data-range-field="price"[^>]*data-range-min="(\d+)"[^>]*data-range-max="(\d+)"/;
  const CARD_PRICE = /data-price="(\d+)"/g;
  const seen = new Map();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== 'assets') walk(full); continue; }
      if (entry.name !== 'developments.html') continue;
      const html = fs.readFileSync(full, 'utf8');
      const bounds = FIELD.exec(html);
      if (!bounds) { fail(path.relative(dist, full), 'the price filter has no min/max bounds.'); continue; }
      const min = Number(bounds[1]);
      const max = Number(bounds[2]);
      // The bound is authored twice: once on the wrapper, where the label and
      // this check read it, and once on each range input, which is what the
      // browser actually enforces. Lowering only the wrapper left the slider
      // starting 26,000 above the cheapest project, so it stayed filtered out
      // of the grid with the label reporting the correct floor above it.
      for (const control of html.matchAll(/<input type="range"[^>]*data-range-input="(min|max)"[^>]*>/g)) {
        const tag = control[0];
        if (!/step="10000"/.test(tag)) continue;
        const bound = Number((/\bmin="(\d+)"/.exec(tag) || [])[1]);
        const ceiling = Number((/\bmax="(\d+)"/.exec(tag) || [])[1]);
        if (bound !== min || ceiling !== max) {
          fail(path.relative(dist, full), `the price slider's ${control[1]} handle runs `
            + `${bound}-${ceiling} but the filter declares ${min}-${max}. The handle is what the `
            + `browser enforces, so the two have to agree.`);
        }
      }
      // Both ends of the slider have to be reachable, and a range input can
      // only stop on min + n*step. The filter treats a handle parked at its
      // own bound as "no limit", so if max is not a whole number of steps
      // above min the top handle stops short, the rule never fires, and every
      // project at or above the ceiling is hidden. Lowering the floor from
      // 270,000 to 269,000 for a 269,000 project did exactly that: the top
      // handle clamped to 4,999,000 and the four projects at or above 5M
      // vanished from a filter nobody had touched, with the label still
      // reading the full range.
      for (const control of html.matchAll(/<input type="range"[^>]*data-range-input="max"[^>]*>/g)) {
        const tag = control[0];
        const step = Number((/\bstep="(\d+)"/.exec(tag) || [])[1]);
        const floor = Number((/\bmin="(\d+)"/.exec(tag) || [])[1]);
        const ceiling = Number((/\bmax="(\d+)"/.exec(tag) || [])[1]);
        if (!step || !Number.isFinite(floor) || !Number.isFinite(ceiling)) continue;
        if ((ceiling - floor) % step !== 0) {
          const reachable = floor + Math.floor((ceiling - floor) / step) * step;
          fail(path.relative(dist, full), `the price slider runs ${floor}-${ceiling} in steps of `
            + `${step}, so its top handle stops at ${reachable} and can never reach ${ceiling}. `
            + 'A handle parked at its bound is what opens the filter up, so every project priced '
            + `at or above ${ceiling} stays hidden. Make (max - min) a whole number of steps.`);
        }
      }
      const prices = [...html.matchAll(CARD_PRICE)].map((m) => Number(m[1])).filter((n) => n > 0);
      if (!prices.length) continue;
      priceRangeChecked += 1;
      seen.set(path.relative(dist, full), `${min}-${max}`);
      const cheapest = Math.min(...prices);
      if (min > cheapest) {
        fail(path.relative(dist, full), `the price filter starts at ${min} but the cheapest `
          + `project on the page is ${cheapest}, so raising the minimum at all hides it.`);
      }
      if (!prices.some((price) => price >= max)) {
        fail(path.relative(dist, full), `the price filter's top handle reads "${max}+" but no `
          + 'project on the page is priced at or above it.');
      }
    }
  };
  if (fs.existsSync(dist)) walk(dist);
  const distinct = new Set(seen.values());
  if (distinct.size > 1) {
    fail('dist', `the price filter carries ${distinct.size} different bounds across the locale `
      + `copies: ${[...seen].map(([file, range]) => `${file} ${range}`).slice(0, 3).join('; ')}.`);
  }
}

let contrastChecked = 0;

// Text colours meet WCAG AA against the grounds they sit on.
//
// The gold read 2.64 against sand and the card label 2.80 against the card
// surface -- 9px uppercase, below even the large-text floor. Transparency was
// the harder half: gold at 0.6 alpha cannot reach 4.5 against a light ground
// no matter how dark the base is, since pure black at that alpha only reaches
// 5.64 and any hue lands lower. Those three had to become solid.
//
// The pairs are listed rather than derived. Working out which ground a colour
// actually lands on needs the cascade, and a guess there would either miss a
// failure or invent one.
{
  const TEXT_ON = [
    ['--nueva-gold', ['--nueva-ivory', '--nueva-cream', '--nueva-sand']],
    ['--card-label', ['--card-surface']],
    ['--card-gold', ['--card-surface']],
    ['--card-muted', ['--card-surface']],
    ['--card-body', ['--card-surface']],
    ['--card-ink', ['--card-surface']],
    ['--bronze', ['--nueva-ivory', '--nueva-cream']],
    // The filled primary button: cream label on the brand gold.
    ['--nueva-cream', ['--nueva-gold']]
  ];
  const css = ['nueva-system.css', 'liora-pages.css']
    .map((f) => path.join(root, 'assets', 'liora', f))
    .filter((f) => fs.existsSync(f))
    .map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const token = (name) => {
    const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
    return m ? m[1] : null;
  };
  const channel = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const contrast = (a, b) => {
    const [la, lb] = [luminance(a), luminance(b)];
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const offenders = [];
  for (const [fg, grounds] of TEXT_ON) {
    const ink = token(fg);
    if (!ink) continue;
    for (const bgName of grounds) {
      const ground = token(bgName);
      if (!ground) continue;
      contrastChecked += 1;
      const value = contrast(ink, ground);
      if (value < 4.5) {
        offenders.push(`${fg} ${ink} on ${bgName} ${ground}: ${value.toFixed(2)}`);
      }
    }
  }
  if (offenders.length) {
    fail('assets/liora', `${offenders.length} text colour(s) fall below the 4.5 contrast `
      + `floor: ${offenders.slice(0, 3).join('; ')}.`);
  }
}

let deliveryDateChecked = 0;

// A translated fact keeps the date the English fact states.
//
// The quick-facts delivery row had been overwritten with a status word in
// German and Russian on six projects: the row read "Fertigstellung: Off-Plan"
// and "Срок сдачи: На стадии строительства" where the English page said
// "Q1 2029". The date was right in the same overlay's hero a few lines above,
// so nothing looked broken on either page on its own -- only a German reader
// was quietly denied a completion date the English reader gets.
//
// The same overlays also each restated availability.checkedDate, which the
// builder already localises from the English value. 126 hand-written copies
// had drifted into four spellings of one Spanish month, so they are gone and
// this keeps them from coming back.
{
  const offenders = [];
  const YEAR = /\b20\d\d\b/;
  const projectsDir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(projectsDir)) {
    for (const dir of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, dir, 'project.json');
      if (!fs.existsSync(file)) continue;
      let project;
      try { project = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
      const englishFacts = Array.isArray(project.quickFacts) ? project.quickFacts : [];
      for (const [locale, overlay] of Object.entries(project.i18n || {})) {
        if (overlay?.availability && 'checkedDate' in overlay.availability) {
          offenders.push(`${dir} [${locale}]: restates availability.checkedDate, which the `
            + 'builder localises from the English value');
        }
        const facts = Array.isArray(overlay?.quickFacts) ? overlay.quickFacts : [];
        englishFacts.forEach((row, index) => {
          const value = Array.isArray(row) ? String(row[1] ?? '') : '';
          if (!YEAR.test(value)) return;
          const translated = Array.isArray(facts[index]) ? String(facts[index][1] ?? '') : '';
          if (!translated) return;
          deliveryDateChecked += 1;
          if (!YEAR.test(translated)) {
            offenders.push(`${dir} [${locale}]: quick fact ${index} is "${translated}" where `
              + `English states "${value}"`);
          }
        });
        const heroEn = String(project.hero?.delivery ?? '');
        const heroTr = String(overlay?.hero?.delivery ?? '');
        if (YEAR.test(heroEn) && heroTr) {
          deliveryDateChecked += 1;
          if (!YEAR.test(heroTr)) {
            offenders.push(`${dir} [${locale}]: hero delivery is "${heroTr}" where English `
              + `states "${heroEn}"`);
          }
        }
      }
    }
  }
  if (offenders.length) {
    fail('content/liora-projects', `${offenders.length} translated fact(s) drop a date the English `
      + `page states: ${offenders.slice(0, 3).join('; ')}.`);
  }
}

let unitCellChecked = 0;

// A unit's price and size are localised on a translated page.
//
// The builder localises the floor and the bedroom count of every availability
// row, so a Spanish page read "Primera planta, 2 dormitorios" and then, in the
// same row, "89.66 sqm" and "€527,500". The price formatter matched only the
// "EUR 527,500" spelling and not the "€527,500" one that 269 of the site's 543
// unit prices use, and a size with no trailing qualifier matched no branch at
// all. Half the table was translated and half was not, on 13 projects.
//
// The check is the rendered page rather than the data: it is the English
// string appearing on a translated page that is the defect.
{
  const offenders = [];
  const projectsDir = path.join(root, 'content', 'liora-projects');
  const dist = path.join(root, 'dist');
  if (fs.existsSync(projectsDir) && fs.existsSync(dist)) {
    for (const dir of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, dir, 'project.json');
      if (!fs.existsSync(file)) continue;
      let project;
      try { project = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
      const units = Array.isArray(project.availability?.units) ? project.availability.units : [];
      if (!units.length || !project.output) continue;
      // Only the shapes the builder is expected to convert.
      const english = new Set();
      for (const unit of units) {
        const price = String(unit?.price ?? '').trim();
        const size = String(unit?.size ?? '').trim();
        if (/^(?:EUR|€)\s*[\d,]+$/.test(price)) english.add(price);
        if (/^[\d.,]+\s*sqm$/i.test(size)) english.add(size);
      }
      if (!english.size) continue;
      for (const locale of ATTR_LOCALES) {
        const page = path.join(dist, locale, project.output);
        if (!fs.existsSync(page)) continue;
        const html = fs.readFileSync(page, 'utf8');
        unitCellChecked += 1;
        const leaked = [...english].filter((value) => html.includes(`>${value}<`));
        if (leaked.length) {
          offenders.push(`${dir} [${locale}]: ${leaked.length} cell(s) still English, e.g. "${leaked[0]}"`);
        }
      }
    }
  }
  if (offenders.length) {
    fail('dist', `${offenders.length} availability table(s) print a unit price or size in English on a `
      + `translated page: ${offenders.slice(0, 3).join('; ')}.`);
  }
}

let realNameChecked = 0;

// A project's real name never reaches its own published pages.
//
// Projects are published under a name of our own, and crm.realName holds the
// developer's name for internal use only. Nothing enforced that: the rule
// lived in a person's head while the name sat in a file the build reads, one
// careless copy away from a page.
//
// Only a project's own pages are checked, in every locale. A name that
// belongs to one project can legitimately be an ordinary word elsewhere:
// "Breeze" is the real name of one development and, separately, the name of a
// villa inside another, so a site-wide scan for these strings reports a leak
// that is not one.
{
  const offenders = [];
  const projectsDir = path.join(root, 'content', 'liora-projects');
  const dist = path.join(root, 'dist');
  if (fs.existsSync(projectsDir) && fs.existsSync(dist)) {
    const locales = ['', ...ATTR_LOCALES];
    for (const dir of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, dir, 'project.json');
      if (!fs.existsSync(file)) continue;
      let project;
      try { project = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
      const real = String(project.crm?.realName || '').trim();
      if (project.crm && 'namePublic' in project.crm && typeof project.crm.namePublic !== 'boolean') {
        offenders.push(`${dir}: crm.namePublic must be true or false`);
        continue;
      }
      // La Morelia is a resale and is published under its own name, so its
      // real name and its published name are the same string. A project flagged
      // crm.namePublic has decided to be published under its own name, so there
      // is nothing to hold back -- but the flag has to mean something: set
      // without the name on its English page, it is a project half switched.
      if (!real) continue;
      if (realNameIsPublic(project)) {
        const english = path.join(dist, project.output || '');
        if (project.crm?.namePublic === true && real !== project.name && project.output && fs.existsSync(english)
          && !fs.readFileSync(english, 'utf8').toLowerCase().includes(real.toLowerCase())) {
          offenders.push(`${dir}: crm.namePublic is set but "${real}" is not on ${project.output}`);
        }
        continue;
      }
      const pattern = new RegExp(`(?<![A-Za-z0-9])${real.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`);
      for (const locale of locales) {
        const page = path.join(dist, locale, project.output || '');
        if (!project.output || !fs.existsSync(page)) continue;
        realNameChecked += 1;
        if (pattern.test(fs.readFileSync(page, 'utf8'))) {
          offenders.push(`${dir}: "${real}" appears on ${path.relative(dist, page)}`);
        }
      }
    }
  }
  if (offenders.length) {
    fail('dist', `${offenders.length} project(s) fail the real-name rule (published without `
      + `crm.namePublic, or flagged without the name): ${offenders.slice(0, 3).join('; ')}.`);
  }
}

let quarterLabelChecked = 0;

// One way of writing a delivery quarter per language.
//
// The same quarter appeared as "3T 2026" on one project and "T3 2027" on the
// next, "K1 2028" beside "Q1 2029", "1. kvartal 2029" beside "K1 2029". Worse,
// several translated labels kept the English "Q": a Spanish page read
// "Estimada Q1 2028" and a Russian one "Ожидается Q2 2027". Nothing failed,
// because each label was correct on its own page; only reading two projects
// side by side showed it.
//
// Headline prose is exempt. A sentence spells the quarter out ("Im Zeitplan
// für das 4. Quartal 2028"), and those all carry an <em> for the emphasis.
{
  // The token each language uses, and the tokens that therefore must not
  // appear in it. Arabic spells the ordinal out and has no short form.
  // Case-sensitive and bounded on both sides. Without the boundaries a
  // case-insensitive "T2" matches the middle of "August 2026", which is a
  // month, not a quarter.
  const CANON = {
    es: { token: /\bT[1-4]\b/, wrong: /\bQ[1-4]\b|\bK[1-4]\b|\bkw\./ },
    fr: { token: /\bT[1-4]\b/, wrong: /\bQ[1-4]\b|\bK[1-4]\b|\bkw\./ },
    de: { token: /\bQ[1-4]\b/, wrong: /\bT[1-4]\b|\bK[1-4]\b|\bkw\./ },
    ru: { token: /[1-4]\s?кв\./, wrong: /\bQ[1-4]\b|\bK[1-4]\b|\bT[1-4]\b/ },
    nl: { token: /\bK[1-4]\b/, wrong: /\bQ[1-4]\b|\bT[1-4]\b|\bkw\./ },
    pl: { token: /\b(?:I|II|III|IV)\s?kw\./, wrong: /\bQ[1-4]\b|\bK[1-4]\b|\bT[1-4]\b/ },
    sv: { token: /\bK[1-4]\b/, wrong: /\bQ[1-4]\b|\bT[1-4]\b|\bkw\./ },
    no: { token: /\bK[1-4]\b/, wrong: /\bQ[1-4]\b|\bT[1-4]\b|\bkw\./ },
    ar: { token: /الربع/, wrong: /\bQ[1-4]\b|\bK[1-4]\b|\bT[1-4]\b/ },
  };
  // Anything that names a quarter, in any language the site has used. The
  // short tokens stay case-sensitive; only the spelled-out words are not.
  const TOKENS = /\bQ\s?[1-4]\b|\b[1-4]\s?T\b|\bT\s?[1-4]\b|\bK\s?[1-4]\b|[1-4]\s*кв|\bkw\.|الربع/;
  const LONG = /kwarta[łl]|kvartal|kwartaal|trimestre|Quartal|квартал|\bkv\./i;
  const NAMES = { test: (s) => TOKENS.test(s) || LONG.test(s) };
  const offenders = [];
  const projectsDir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(projectsDir)) {
    for (const dir of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, dir, 'project.json');
      if (!fs.existsSync(file)) continue;
      let project;
      try { project = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
      for (const [locale, overlay] of Object.entries(project.i18n || {})) {
        const rules = CANON[locale];
        if (!rules) continue;
        const visit = (node) => {
          if (typeof node === 'string') {
            // A short label, not a sentence, naming a quarter of a year.
            if (node.length > 46 || node.includes('<em>')) return;
            if (!/20\d\d/.test(node) || !NAMES.test(node)) return;
            quarterLabelChecked += 1;
            if (rules.wrong.test(node)) {
              offenders.push(`${dir} [${locale}]: "${node}" uses another language's quarter`);
            } else if (LONG.test(node)) {
              offenders.push(`${dir} [${locale}]: "${node}" spells the quarter out`);
            } else if (!rules.token.test(node)) {
              offenders.push(`${dir} [${locale}]: "${node}" has no recognised quarter`);
            }
            return;
          }
          if (Array.isArray(node)) { node.forEach(visit); return; }
          if (node && typeof node === 'object') Object.values(node).forEach(visit);
        };
        visit(overlay);
      }
    }
  }
  if (offenders.length) {
    fail('content/liora-projects', `${offenders.length} delivery label(s) write the quarter in a `
      + `form the language does not use elsewhere: ${offenders.slice(0, 3).join('; ')}.`);
  }
}

let factAgreementChecked = 0;

// A fact stated twice inside one project must be stated the same way.
//
// Every guard above this one compares a project against a translation, a
// sibling project or a rendered page. None of them compares a project against
// itself, and that is where the worst failure of the year lived: one scheme
// carried "Q4 2027" on its card and "Q2 2028" in its quick facts, two dates
// that could not both be true, for months. Each was correct in isolation, so
// nothing had anything to disagree with.
//
// The same shape turned up in the structured data: a project whose page read
// "From EUR 527,500" told Google 595,200 through schema.price, which is the
// number a search result prints. The page was right and the machine-readable
// copy of the page was wrong, which is the hardest version to notice.
//
// Only facts that are genuinely the same fact are compared. Two were left out
// deliberately: discovery.bedrooms is a filter facet holding a minimum ("2"
// where the page says "2-3 bedrooms"), and the property type is written in the
// singular in the hero and the plural on the card by design. Comparing either
// would fail on correct data.
{
  const asMoney = (value) => {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    const match = String(value ?? '').replace(/[.\s ]/g, '').match(/(\d[\d,]*)/);
    return match ? Number(match[1].replace(/,/g, '')) : null;
  };
  // "Q2 2028", "Estimated Q2 2028" and "Phase I - 2026" all reduce to the
  // quarter and year, or the year alone when that is all the label commits to.
  const asDelivery = (value) => {
    const text = String(value ?? '');
    const q = text.match(/Q\s*([1-4])\s*(20\d\d)/i) || text.match(/([1-4])\s*[\/-]\s*(20\d\d)/);
    if (q) return `Q${q[1]} ${q[2]}`;
    const y = text.match(/(20\d\d)/);
    return y ? y[1] : null;
  };
  const labelled = (rows, re) => {
    for (const row of rows || []) {
      if (Array.isArray(row) && row.length > 1 && re.test(String(row[0]))) return row[1];
    }
    return null;
  };

  const offenders = [];
  const projectsDir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(projectsDir)) {
    for (const dir of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, dir, 'project.json');
      if (!fs.existsSync(file)) continue;
      let project;
      try { project = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }

      const claims = {
        'delivery date': {
          hero: asDelivery(project.hero?.delivery),
          card: asDelivery(labelled(project.card?.meta, /deliver/i)),
          'quick facts': asDelivery(labelled(project.quickFacts, /deliver/i)),
        },
        'starting price': {
          hero: asMoney(project.hero?.startingPrice),
          card: asMoney(labelled(project.card?.meta, /^from$/i)),
          'quick facts': asMoney(labelled(project.quickFacts, /starting price/i)),
          'schema.price': asMoney(project.schema?.price),
          'crm.priceMin': asMoney(project.crm?.priceMin),
          'discovery.price': asMoney(project.discovery?.price),
        },
      };

      for (const [fact, sources] of Object.entries(claims)) {
        const stated = Object.entries(sources).filter(([, v]) => v !== null && v !== undefined && v !== '');
        if (stated.length < 2) continue;
        factAgreementChecked += 1;
        const distinct = new Set(stated.map(([, v]) => String(v)));
        if (distinct.size > 1) {
          offenders.push(`${dir}: ${fact} is ${stated.map(([k, v]) => `${v} (${k})`).join(' but ')}`);
        }
      }

      // The list of available units is the evidence for the count beside it.
      const list = project.crm?.availableUnitsList;
      const available = project.crm?.availableUnits;
      if (Array.isArray(list) && list.length && typeof available === 'number') {
        factAgreementChecked += 1;
        if (available !== list.length) {
          offenders.push(`${dir}: crm.availableUnits is ${available} but availableUnitsList holds ${list.length}`);
        }
      }
      // totalUnits 0 means nobody has filled it in, not a scheme with no homes.
      const total = project.crm?.totalUnits;
      if (typeof available === 'number' && typeof total === 'number' && total > 0) {
        factAgreementChecked += 1;
        if (available > total) {
          offenders.push(`${dir}: ${available} of ${total} available, which is more homes than the scheme has`);
        }
      }
    }
  }
  if (offenders.length) {
    fail('content/liora-projects', `${offenders.length} project(s) state one fact two ways: `
      + `${offenders.slice(0, 4).join('; ')}.`);
  }
}

let imageReviewChecked = 0;

// No image ships without having been looked at.
//
// Every other guard here reads text. The anonymisation one scans 520 project
// pages for the developer's own name and catches it in prose, alt text, a
// caption or a filename -- and it cannot read pixels. Two of the renders
// delivered for playa-del-angel-residences carried the developer's name
// inside the image, engraved on the entrance gate and set in letters on the
// spa wall. Every text check was green on both.
//
// OCR in the build would be the direct answer and the wrong trade: a system
// dependency on the deploy path, run across 1,677 files, for something that
// turns up a few times a year. Recording the review is cheap and total. An
// image is keyed by the hash of its bytes, so a replaced or re-cropped file
// falls out of the manifest and has to be looked at again.
//
//   node scripts/review_project_images.mjs --project=<slug>
{
  const dir = path.join(root, 'content', 'liora-projects');
  const manifest = readManifest(root);
  const offenders = [];

  if (fs.existsSync(dir)) {
    for (const slug of fs.readdirSync(dir)) {
      const file = path.join(dir, slug, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));

      for (const rel of projectImagePaths(project)) {
        const abs = path.join(root, rel);
        if (!fs.existsSync(abs)) {
          offenders.push(`${rel} is in ${slug}'s record but not on disk`);
          continue;
        }
        imageReviewChecked += 1;
        const entry = manifest[rel];
        if (!entry) {
          offenders.push(`${rel} has never been reviewed`);
        } else if (entry.sha !== imageHash(abs)) {
          offenders.push(`${rel} changed since it was reviewed on ${entry.reviewed}`);
        }
      }
    }
  }

  if (offenders.length) {
    fail('content/liora-projects', `${offenders.length} image(s) would ship without a review. `
      + `Open them, then record with scripts/review_project_images.mjs --project=<slug> --confirm: `
      + `${offenders.slice(0, 4).join('; ')}.`);
  }
}

let inlineScriptChecked = 0;

// Every inline script on every page parses.
//
// The Polish homepage was black. "Dwupoziomowe penthouse'y" -- Polish
// pluralises a borrowed noun with an apostrophe -- was substituted into a
// single-quoted JavaScript literal and closed it. One syntax error stops the
// whole script, so nothing it was going to draw got drawn.
//
// Nothing saw it. The page validated, the translation was present and correct
// Polish, the string was in the element it belonged to, and the markup was
// well formed. The language it broke was the one no other guard reads.
{
  const offenders = [];
  for (const file of everyHtmlFile(dist)) {
    const html = fs.readFileSync(file, 'utf8');
    const pattern = /<script([^>]*)>([\s\S]*?)<\/script>/g;
    let match;
    while ((match = pattern.exec(html)) !== null) {
      const [, attrs, body] = match;
      // Skip anything that is not JavaScript: src= loads a file checked on its
      // own, and application/ld+json is data.
      if (/\bsrc=/.test(attrs)) continue;
      const type = (attrs.match(/type\s*=\s*["']([^"']+)["']/) || [])[1];
      if (type && !/^(text\/javascript|module|application\/javascript)$/.test(type)) continue;
      if (!body.trim()) continue;
      inlineScriptChecked += 1;
      try {
        new Function(body);
      } catch (error) {
        offenders.push(`${path.relative(dist, file)}: ${error.message}`);
        break;
      }
    }
  }
  if (offenders.length) {
    fail(`${offenders.length} page(s) carry an inline script that does not parse, which stops everything after it `
      + `from running: ${offenders.slice(0, 4).join('; ')}.`);
  }
}

let amenityOverlapChecked = 0;

// A project names one thing once.
//
// The amenity values come from however each seller worded it, so the catalogue
// carries "Gym", "Private gyms", "Equipped gym in communal area" and "Fully
// equipped gym" as four entries for one thing. Filling the lists from each
// project's own prose then put two of them on the same project, and the grid
// drew a card for each: "Coworking" beside "Coworking space", "Landscaped
// gardens" beside "Landscaped communal gardens".
//
// Two values that carry the same description are the same thing -- that is
// what writing one explanation per concept settled -- so this reuses it rather
// than keeping a second list of synonyms that could drift from the first.
{
  const notes = JSON.parse(fs.readFileSync(path.join(root, 'content', 'i18n', 'amenity-descriptions.json'), 'utf8'));
  const concept = new Map();
  for (const [name, entry] of Object.entries(notes)) concept.set(name, entry.en);
  const offenders = [];
  const dir = path.join(root, 'content', 'liora-projects');
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(dir, entry.name, 'project.json');
    if (!fs.existsSync(file)) continue;
    const project = JSON.parse(fs.readFileSync(file, 'utf8'));
    const seen = new Map();
    for (const amenity of project.crm?.amenities || []) {
      amenityOverlapChecked += 1;
      const key = concept.get(amenity);
      if (!key) continue;
      if (seen.has(key)) offenders.push(`${entry.name}: "${seen.get(key)}" and "${amenity}" are the same thing`);
      else seen.set(key, amenity);
    }
  }
  if (offenders.length) {
    fail(`${offenders.length} project(s) list one amenity twice under two names, so the grid draws it twice: `
      + `${offenders.slice(0, 4).join('; ')}.`);
  }
}

// BEGIN spanish-register helper
// Spanish on this site addresses the reader as USTED, never as tu.
//
// The old guard left Spanish out on purpose: "Compara por usted los precios" is
// the third person describing what Nueva Living does, "Compara el espacio
// exterior" is a tu imperative, and the two are spelled identically, so any
// pattern that catches the second flags the first. That left roughly 200 tu
// forms live in four places at once ("Define lo que realmente quiere", "Lo que
// haces usted", "si finalmente no sigues adelante", "Visita y decide", "¿Lo
// sabias?", "Usa nuestro asistente de IA", the project overlays' "Recibe...",
// "Conoce en persona..."), because a page can be consistent with itself while
// the language around it is not.
//
// So this does NOT try to be clever about the ambiguous verbs. It flags only
// forms that cannot be read as anything else, in four groups:
//   1. tu pronouns and possessives: tu, tus, tuyo, ti, contigo, te (and the
//      vosotros set, which Spain-Spanish usted copy never uses either).
//   2. second-person verb endings that no third person shares: tienes, puedes,
//      sabes, sigues, haces, sabias, recibiras, comprarias, solicitaste...
//   3. second-person subjunctives after the words that trigger them, which is
//      the only place they can be told from plural nouns ("firmes" is also an
//      adjective; "antes de que firmes" is not): reserves, decidas, tengas...
//   4. tu imperatives, two ways: enclitic forms that differ from usted by
//      spelling alone (asegurate / aseguRESE, escribenos / escribaNOS), and
//      segment-initial imperatives that are named WITH the complement that
//      makes them an instruction ("Reserva la vivienda", "Visita y decide",
//      "Consulta sobre", "Pregunta por"). A bare "Define" or "Recibe" is not
//      flagged, nor is "Compara por usted", "Incluye plaza de garaje?" or
//      "pide un precio medio": those are the third person and stay legal.
// A new tu verb will not be recognised until it is listed here -- add it with
// its complement, and add the usted form to a test case. The cost of a miss is
// one stray tu; the cost of a false alarm is people ignoring the guard.
const esTuWord = (alternatives) => new RegExp(`(?<!\\p{L})(?:${alternatives})(?!\\p{L})`, 'giu');
const ES_TU_PRONOUN = esTuWord('tu|tú|tus|tuyo|tuya|tuyos|tuyas|ti|contigo|te|vosotros|vosotras|vuestro|vuestra|vuestros|vuestras');
const ES_TU_VERB = esTuWord([
  // present
  'tienes', 'puedes', 'quieres', 'necesitas', 'sabes', 'sigues', 'haces(?! de luz)', 'ves', 'eres', 'estás', 'vas',
  'debes', 'usas', 'buscas', 'prefieres', 'piensas', 'entiendes', 'llegas', 'vienes', 'dices', 'pides', 'decides',
  'eliges', 'asumes', 'comprometes', 'obtienes', 'generas', 'presentas', 'recomiendas', 'conoces', 'compartes',
  'vendes', 'alquilas', 'recibes', 'escribes', 'envías', 'dejas', 'miras',
  // imperfect, conditional, preterite, future
  'sabías', 'querías', 'tenías', 'podías', 'hacías', 'ibas', 'estabas', 'eras', 'buscabas', 'comprarías',
  'obtendrías', 'tendrías', 'podrías', 'querrías', 'deberías', 'solicitaste', 'compraste', 'recibirás', 'querrás',
  'tendrás', 'podrás', 'verás', 'sabrás', 'necesitarás', 'encontrarás', 'estarás', 'serás', 'llegarás', 'deberás',
  'harás', 'irás', 'vendrás', 'elegirás', 'decidirás', 'pagarás', 'firmarás', 'reservarás', 'visitarás',
  'has (?:guardado|visto|decidido|elegido)', 'fijáis', 'tenéis', 'podéis', 'queréis', 'sabéis', 'necesitáis', 'estáis',
].join('|'));
const ES_TU_SUBJUNCTIVE = new RegExp(
  '(?<!\\p{L})(?:que|cuando|si|aunque|mientras|donde|como|cuanto|quien|vez)\\s+'
  + '(?:(?:ya|no|nunca|solo|siempre|se|te|le|nos|lo|la|las|los)\\s+){0,2}'
  + '(?:reserves|decidas|firmes|visites|tengas|puedas|sepas|quieras|hayas|vayas|hagas|digas|elijas|prefieras|'
  + 'necesites|busques|compres|pagues|contrates|empieces|termines|llegues|vengas|estés|seas|cierres|abras|pidas|'
  + 'sigas|pongas|salgas|lleves|traigas|conozcas|recibas|cuentes|cambies|mires|pruebes|pienses|sientas|recuerdes|'
  + 'olvides|entiendas|consultes|revises|compruebes|verifiques|confirmes|utilices|tomes|encuentres|explores|'
  + 'descubras|presentes|definas|prepares|dejes|ahorres|gastes|inviertas|obtengas|consigas|logres|alcances|'
  + 'mantengas|conserves|cuides|disfrutes|aproveches|dispongas|exijas|requieras|permitas|muevas|pierdas|ganes|cobres)'
  + '(?!\\p{L})', 'giu');
const ES_TU_ENCLITIC = esTuWord([
  'asegúrate', 'fíjate', 'múdate', 'desplázate', 'regístrate', 'quédate', 'siéntate', 'suscríbete', 'únete',
  'acércate', 'prepárate', 'infórmate', 'ponte', 'hazte', 'vete', 'mantente', 'sitúate', 'ubícate',
  'contáctanos', 'escríbenos', 'llámanos', 'háblanos', 'cuéntanos', 'dinos', 'pregúntanos', 'pídenos',
  'envíanos', 'visítanos', 'déjanos', 'ayúdanos', 'preséntanos', 'descúbrelo', 'compáralo', 'compáralos',
  'compárala', 'compáralas', 'trátala', 'trátalo', 'inténtalo', 'pruébalo', 'cuéntame', 'avísame',
].join('|'));
// Segment-initial tu imperatives. Each verb carries the complement that makes it an instruction, and
// the lookahead leaves the third-person homographs alone ("Compara por usted", "Define" on its own).
const esHead = (verb, complement) => (complement
  ? `${verb}(?=\\s+(?:${complement})(?!\\p{L}))`
  : `${verb}(?!\\p{L})`);
const ES_TU_HEAD = new RegExp('^(?:' + [
  ['Recibe(?!\\s+una\\s+lista\\s+personalizada)', '\\S+'], ['Conoce', 'en\\s+persona|el|la|los|las'],
  ['Consulta', 'sobre|por|nuestro|nuestra|cómo|qué'], ['Pregunta', 'por|sobre|qué|si|cuánto|cuándo|cómo|dónde'],
  ['Selecciona', '\\S+'], ['Recorre', 'el|la|los|las'], ['Elige', 'por|un|una|el|la|su'],
  ['Comenta', 'la|el|los|las'], ['Utiliza', 'la|el|los|las|nuestra|nuestro'], ['Usa', 'nuestro|nuestra|el|la|los|las'],
  ['Prueba', 'con|los|las|a|el|la'], ['Presenta', 'a\\s+alguien'], ['Organiza', 'una|un'], ['Vuelve', 'a|pronto'],
  ['Define', 'su|lo'], ['Decide', 'su|entre|qué|si|cómo|dónde'], ['Paga', 'el|la|su|los|las'],
  ['Valora', 'abrir|la|el|su|qué|si'], ['Prepara', 'la|el'], ['Sigue', 'explorando|buscando|leyendo'],
  ['Toca', 'el|la|los|las|cualquier'],
  ['Suma', 'los|las|el|la'], ['Comienza', 'su|por|con'], ['Recomienda', 'un|una|a\\s+alguien'],
  ['Planifica', 'y|el|la|su'], ['Contrata', 'a|un|una|el'], ['Aclara', 'cómo|qué|si|para'],
  ['Consigue', 'el|la|los|las|su'], ['Disfruta', 'de'], ['Haz', 'que|clic|click|una|un'],
  ['Lee', 'la|el|las|los|más'], ['Calcula', 'su|el|la'], ['Guarda', 'un|una|el|la|su'],
  ['Visita', 'la|el|las|los|y|nuestra|nuestro'], ['Reserva', 'la|el|una|un|con|ya|ahora|hoy'],
  ['Elabora', 'una|un|el|la|su'], ['Compara(?!\\s+por\\s+usted)', 'su|ambos'],
  ['Describe', 'la|el|su'], ['Descubre', 'el|la|los|las|cómo|qué|dónde'], ['Revisa', 'el|la|los|las|su|que'],
  ['Trabaja', 'sin|desde'], ['Mantente'], ['Obtén', 'su|el|la'], ['Mantén', 'su|el|la|en'], ['Múdate'], ['Cierra\\s+y\\s+vete'],
  ['Ten', 'en\\s+cuenta|claro|presente|a\\s+mano|cuidado'], ['Presupuesta', 'jardinero|el|la|un|una'],
].map(([verb, complement]) => esHead(verb, complement)).join('|') + ')', 'iu');
const ES_TU_ENTITIES = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", middot: '·', mdash: '—', ndash: '–', euro: '€',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í',
  Oacute: 'Ó', Uacute: 'Ú', ntilde: 'ñ', Ntilde: 'Ñ', uuml: 'ü', iexcl: '¡', iquest: '¿',
};
// Returns [{ why, text }] for every tu form in a Spanish string, a fragment of markup, or a whole page.
function spanishTuFindings(source) {
  const found = [];
  const text = String(source)
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '\n')
    .replace(/<[^>]*>/g, '\n')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([A-Za-z]+);/g, (whole, name) => ES_TU_ENTITIES[name] ?? whole);
  const note = (why, re) => {
    for (const match of text.matchAll(re)) {
      const at = match.index;
      let start = Math.max(0, at - 30);
      if (start > 0) { // begin on a word boundary, not in the middle of one
        const space = text.indexOf(' ', start);
        if (space !== -1 && space < at) start = space + 1;
      }
      found.push({ why, text: text.slice(start, at + match[0].length + 24).replace(/\s+/g, ' ').trim() });
    }
  };
  note('tu pronoun or possessive', ES_TU_PRONOUN);
  note('second-person verb', ES_TU_VERB);
  note('second-person subjunctive', ES_TU_SUBJUNCTIVE);
  note('tu imperative with an enclitic', ES_TU_ENCLITIC);
  // Segment-initial imperatives: a line, a sentence, or the part after a colon or semicolon.
  // A question ("¿Conoce a alguien...?") is the usted present indicative and is skipped.
  for (const line of text.split('\n')) {
    for (const piece of line.matchAll(/[^.!?:;¿¡]+[.!?:;]?/g)) {
      const segment = piece[0].replace(/^[\s"'«»“”\-–—•*(]+/, '');
      if (!segment || segment.endsWith('?')) continue;
      // After a tag boundary a lower-case verb is the tail of a sentence the markup interrupted
      // ("<a>dónde comprar en Estepona</a> presenta la Nueva Milla de Oro"), which is third person.
      if (piece.index === 0 && !/^\p{Lu}/u.test(segment)) continue;
      const head = segment.match(ES_TU_HEAD);
      if (head) found.push({ why: 'tu imperative', text: segment.slice(0, 48).trim() });
    }
  }
  return found;
}
// END spanish-register helper

let spanishRegisterChecked = 0;
let addressFormChecked = 0;

// One form of address per language, in the translation tables too.
//
// There is already a guard on the built pages. It did not catch this, because
// a page is consistent with itself: the tables that use the plural were whole
// files, so every page built from them read the same way, and only reading two
// pages side by side would show it.
//
// Norwegian said "dere" -- plural you -- in 57 strings across six files, for
// English that reads "how you intend to use the home". The rest of the site
// says "du" in 593 places. Spanish mixed a tu imperative with an usted
// possessive inside one sentence: "Ten claro SU presupuesto".
{
  const WRONG = [
    // "deres" is also the third person -- "bassengene deres" is "their pools"
    // -- so only the unambiguous "dere" is checked.
    ['no', /\bdere\b/i, 'plural "dere" where the site says "du"'],
    ['sv', /\b(du|dig|ditt|dina)\b/i, 'informal "du" where the site says "ni"'],
    ['de', /\b(du|dich|dein|deine)\b/i, 'informal "du" where the site says "Sie"'],
    // \b in JavaScript is ASCII, so an accent reads as a word boundary and
    // "prêtes" matched \btes\b. Anchored to real whitespace instead.
    ['fr', /(?:^|\s)(tu|ton|tes|toi)(?=\s|$|[,.;:])/, 'informal "tu" where the site says "vous"'],
    // Spanish is not in this list because it needs more than one regex: it is
    // checked below by spanishTuFindings(), which flags only the forms that
    // cannot be read as the third person ("Compara por usted" stays legal,
    // "Compara su lista" does not). See the helper for what it recognises.
  ];
  const dir = path.join(root, 'scripts', 'lib');
  const offenders = [];
  for (const name of fs.readdirSync(dir)) {
    if (!/translations.*\.mjs$/.test(name)) continue;
    const src = fs.readFileSync(path.join(dir, name), 'utf8');
    for (const [locale, pattern, why] of WRONG) {
      const values = [...src.matchAll(new RegExp(`\\b${locale}:\\s*(['"])([\\s\\S]*?)(?<!\\\\)\\1`, 'g'))];
      for (const [, , value] of values) {
        addressFormChecked += 1;
        if (pattern.test(value)) offenders.push(`${name} [${locale}] ${why}: "${value.slice(0, 44)}"`);
      }
    }
    // Spanish: usted, never tu. The key may be quoted ("es":) in the JSON-shaped tables.
    for (const match of src.matchAll(/(?<![\w$.])['"]?es['"]?\s*:\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) {
      addressFormChecked += 1;
      for (const found of spanishTuFindings(match[2])) offenders.push(`${name} [es] ${found.why}: "${found.text}"`);
    }
  }
  if (offenders.length) {
    fail('translation tables', `${offenders.length} translation(s) address the reader the way the rest of that language does not: `
      + `${offenders.slice(0, 4).join('; ')}.`);
  }
}

// Spanish overlays and string files: usted, never tu.
//
// The table check above reads the translation tables. The Spanish that
// reaches a page also comes from the 86 project overlays (i18n.es), the area
// guides and content/i18n, none of which that check sees -- and the project
// overlays were where "Recibe la disponibilidad...", "Conoce en persona...",
// "Consulta sobre..." and "Elige por planta" sat, in the same sentences as
// "su presupuesto". Read the authority, not a list of files: every string
// under an `es` key in these JSON sources.
{
  const offenders = [];
  const scan = (where, node) => {
    if (typeof node === 'string') {
      spanishRegisterChecked += 1;
      for (const found of spanishTuFindings(node)) offenders.push(`${where} ${found.why}: "${found.text}"`);
    } else if (Array.isArray(node)) {
      node.forEach((child, index) => scan(`${where}[${index}]`, child));
    } else if (node && typeof node === 'object') {
      for (const [key, child] of Object.entries(node)) scan(`${where}.${key}`, child);
    }
  };
  const projectsDir = path.join(root, 'content', 'liora-projects');
  for (const entry of fs.readdirSync(projectsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(projectsDir, entry.name, 'project.json');
    if (!fs.existsSync(file)) continue;
    scan(`${entry.name} i18n.es`, JSON.parse(fs.readFileSync(file, 'utf8')).i18n?.es);
  }
  const areas = JSON.parse(fs.readFileSync(path.join(root, 'content', 'nueva-areas.json'), 'utf8'));
  for (const area of areas) scan(`area ${area.slug} i18n.es`, area.i18n?.es);
  const i18nDir = path.join(root, 'content', 'i18n');
  for (const name of fs.readdirSync(i18nDir).filter((f) => f.endsWith('.json') && f !== 'locales.json')) {
    const entries = JSON.parse(fs.readFileSync(path.join(i18nDir, name), 'utf8'));
    for (const [key, value] of Object.entries(entries)) {
      if (value && typeof value === 'object' && value.es !== undefined) scan(`${name} "${key}".es`, value.es);
    }
  }
  if (offenders.length) {
    fail('Spanish overlays', `${offenders.length} Spanish string(s) address the reader as tu, where the site says usted: `
      + `${offenders.slice(0, 4).join('; ')}${offenders.length > 4 ? `; ...and ${offenders.length - 4} more` : ''}.`);
  }
}

// Spanish written into the runtime scripts (assets/liora/*.js) is the same Spanish
// a visitor reads, but it is neither in a page nor in an overlay: the shortlist
// drawer says "Guardado en tu Lista" and "Enviar tu Lista" from a table inside
// nueva-shortlist.js. A warning rather than a failure, because a guard that
// goes in red is not the house habit; make it fail() once the scripts are clean.
{
  const scriptsDir = path.join(root, 'assets', 'liora');
  for (const name of fs.readdirSync(scriptsDir).filter((f) => f.endsWith('.js')).sort()) {
    const src = fs.readFileSync(path.join(scriptsDir, name), 'utf8');
    for (const match of src.matchAll(/(?<![\w$.])['"]?es['"]?\s*:\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) {
      spanishRegisterChecked += 1;
      for (const found of spanishTuFindings(match[2])) {
        fail(`assets/liora/${name}`, `Spanish runtime string addresses the reader as tu (${found.why}): "${found.text}"`);
      }
    }
  }
}

let amenityNoteChecked = 0;

// An amenity description exists in all ten languages or in none.
//
// The line is definitional -- what the thing is, never how many of it you get
// -- so it is written once per amenity rather than once per project. A gap in
// one language would print the English line under a Polish heading, which no
// other guard would see: it is one short sentence in an element that is
// supposed to hold a short sentence.
{
  const file = path.join(root, 'content', 'i18n', 'amenity-descriptions.json');
  const notes = JSON.parse(fs.readFileSync(file, 'utf8'));
  const locales = ['en', 'es', 'fr', 'de', 'ru', 'ar', 'nl', 'pl', 'no', 'sv'];
  const gaps = [];
  for (const [amenity, entry] of Object.entries(notes)) {
    amenityNoteChecked += 1;
    const missing = locales.filter((l) => !entry[l] || !entry[l].trim());
    if (missing.length) gaps.push(`${amenity}: missing ${missing.join(', ')}`);
  }
  if (gaps.length) {
    fail(`${gaps.length} amenity description(s) are not written in every language, so the card would fall back `
      + `to English under a translated heading: ${gaps.slice(0, 4).join('; ')}.`);
  }
}

let pairShapeChecked = 0;

// The fields the renderer destructures as [title, body].
//
// why.points, privateViewing.insights, investment.cards, trustDossier.cards,
// lifestyle.panels and projectFile-style document rows are all read as
// `.map(([title, body]) => ...)`. A plain string in one of those destructures
// into its first two characters, so "Every one of the eighty homes..." renders
// as a heading "E" above a paragraph "v".
//
// That shipped. Altos Terrace went live with why.points and
// privateViewing.insights as strings, and every one of the guards above passed
// it: the text was present, translated, the right length, in the right
// alphabet, and in an element. It was simply the wrong two characters of it.
//
// card.meta is deliberately not in this list. It takes both shapes across the
// site and both render: read as [label, value] a plain string simply fails the
// price lookup and the card falls back to the hero price.
{
  const PAIR_FIELDS = [
    ['why', 'points'], ['privateViewing', 'insights'], ['investment', 'cards'],
    ['trustDossier', 'cards'], ['lifestyle', 'panels'],
  ];
  const offenders = [];
  for (const entry of fs.readdirSync(path.join(root, 'content', 'liora-projects'), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(root, 'content', 'liora-projects', entry.name, 'project.json');
    if (!fs.existsSync(file)) continue;
    const project = JSON.parse(fs.readFileSync(file, 'utf8'));
    const check = (node, where) => {
      for (const [section, key] of PAIR_FIELDS) {
        const items = node?.[section]?.[key];
        if (!Array.isArray(items) || !items.length) continue;
        pairShapeChecked += 1;
        const strings = items.filter((i) => typeof i === 'string');
        if (strings.length) {
          offenders.push(`${entry.name}${where} ${section}.${key}: ${strings.length} string(s), e.g. "${strings[0].slice(0, 42)}"`);
        }
      }
    };
    check(project, '');
    for (const [locale, overlay] of Object.entries(project.i18n || {})) check(overlay, ` [${locale}]`);
  }
  if (offenders.length) {
    fail(`${offenders.length} field(s) hold a plain string where the renderer destructures [title, body], so only `
      + `the first two characters are drawn: ${offenders.slice(0, 4).join('; ')}.`);
  }
}

let amenityCatalogueChecked = 0;

// Every amenity a project lists has a catalogue entry.
//
// The amenities grid draws a category and an icon from
// content/amenities-catalogue.json. A value with no entry still gets a card --
// dropping it would hide something the project actually has -- but it lands
// under Services with a generic mark, which is a quiet wrong answer rather
// than a visible one. So the build fails on it here instead.
//
// The catalogue was derived by keyword rules and the rules were wrong twice:
// an unbounded "spa" filed nine parking and coworking entries under wellness,
// and "thermal" caught aerothermal hot water. That is why the rules are gone
// and the file is checked.
{
  const projectsDir = path.join(root, 'content', 'liora-projects');
  const cataloguePath = path.join(process.cwd(), 'content', 'amenities-catalogue.json');
  const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
  const known = new Set(Object.keys(catalogue.amenities));
  const categories = new Set(catalogue.categories);
  const missing = new Map();
  const badCategory = [];
  for (const entry of fs.readdirSync(projectsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(projectsDir, entry.name, 'project.json');
    if (!fs.existsSync(file)) continue;
    const project = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const amenity of project.crm?.amenities || []) {
      amenityCatalogueChecked += 1;
      if (!known.has(amenity)) {
        if (!missing.has(amenity)) missing.set(amenity, entry.name);
      } else if (!categories.has(catalogue.amenities[amenity].category)) {
        badCategory.push(`${amenity} -> ${catalogue.amenities[amenity].category}`);
      }
    }
  }
  if (missing.size) {
    fail(`${missing.size} amenity value(s) are not in content/amenities-catalogue.json, so they would be drawn `
      + `under Services with a generic icon: `
      + `${[...missing].slice(0, 5).map(([a, p]) => `"${a}" (${p})`).join('; ')}.`);
  }
  if (badCategory.length) {
    fail(`${badCategory.length} catalogue entr(ies) name a category that is not in the catalogue's own list: `
      + `${badCategory.slice(0, 4).join('; ')}.`);
  }
}

let tagDelimiterChecked = 0;

// A closing tag that lost its "<".
//
// The homepage locale table matches on '>Costa del Sol Areas<'. The angle
// brackets are anchors, pinning the match to the tag boundary so the phrase is
// not replaced wherever else it appears. Five locales carried them in the
// replacement. Four did not, so for those four the replacement did not
// translate the label -- it deleted the delimiters. The opening span kept its
// attribute but lost its ">", the closing tag lost its "<", and nl, pl, sv and
// no printed "7" on the homepage with nothing underneath it.
//
// Nothing failed. The browser recovers from both halves without a word, the
// page scores as valid, every locale guard passed because the Dutch text was
// present in the file -- it simply was not inside an element any more. It took
// someone looking at the homepage and asking why the number had no label.
//
// This checks the built pages rather than the table, because the table is only
// one way to produce the shape. A closing tag with no "<" before it is never
// intentional, which makes it a cheap and total thing to assert.
{
  const closingTagNoAngle = /(?<!<)\/(?:span|div|p|h[1-6]|a|li|ul|ol|td|th|tr|section|article|figure|strong|em|summary|details)>/;
  const offenders = [];
  for (const file of everyHtmlFile(dist)) {
    const html = fs.readFileSync(file, 'utf8');
    tagDelimiterChecked += 1;
    const hit = closingTagNoAngle.exec(html);
    if (!hit) continue;
    const near = html.slice(Math.max(0, hit.index - 60), hit.index + 20).replace(/\s+/g, ' ').trim();
    offenders.push(`${path.relative(dist, file)} (...${near})`);
  }
  if (offenders.length) {
    fail(`${offenders.length} page(s) carry a closing tag with no "<" before it, so the element it should close is not an element. `
      + `Usually a locale entry anchored with > ... < whose replacement omits the delimiters: `
      + `${offenders.slice(0, 4).join('; ')}.`);
  }
}

let footerShapeChecked = 0;

// One footer across the site.
//
// There were four. The homepage had three columns and two links under
// Projects; about and guides had four columns and ten; property pages eleven;
// developments fourteen, five of which it listed twice. Every one of them was
// correct read on its own, which is why it survived: the only way to see it
// was to open two page types side by side. It also published the business two
// ways -- 180 pages gave the Spanish office line, four gave a Swedish
// WhatsApp number -- so which number a visitor called depended on where they
// landed.
//
// scripts/lib/site_footer.mjs is the one shape now, and this checks the built
// pages against that module rather than against each other, because two pages
// can drift together.
{
  const dist = path.join(root, 'dist');
  const offenders = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return walk(full);
      return entry.name.endsWith('.html') ? [full] : [];
    });
  };

  // The old check skipped any footer without its column class, so a footer in a new shape would
  // have passed unread. Now a page still carrying the old footer fails, and the new one is read
  // against site_footer.mjs link by link.
  for (const file of walk(dist)) {
    const html = fs.readFileSync(file, 'utf8');
    const matches = [...html.matchAll(/<footer(?:\s[^>]*)?>[\s\S]*?<\/footer>/gi)];
    const footer = matches.at(-1);
    if (!footer) continue;
    const block = footer[0];
    const rel = path.relative(dist, file);
    if (/class="footer-(grid|col-title)"/.test(block)) { offenders.push(`${rel}: still carries the old footer`); continue; }
    if (!block.startsWith('<footer class="nf"')) continue;
    footerShapeChecked += 1;
    const cols = [...block.matchAll(/<nav class="nf-col"[\s\S]*?<\/nav>/g)].map((m) => (m[0].match(/<a /g) || []).length);
    if (cols.length !== 2 || cols[0] !== FOOTER_EXPLORE_LINKS.length || cols[1] !== FOOTER_COMPANY_LINKS.length) {
      offenders.push(`${rel}: Explore/Company links ${cols.join('/')}, expected ${FOOTER_EXPLORE_LINKS.length}/${FOOTER_COMPANY_LINKS.length}`);
    }
    const legal = (block.match(/<ul class="nf-legal"[\s\S]*?<\/ul>/) || [''])[0];
    if ((legal.match(/<a /g) || []).length !== FOOTER_LEGAL_LINKS.length) offenders.push(`${rel}: legal links are not the ${FOOTER_LEGAL_LINKS.length} in site_footer.mjs`);
    if (!legal.includes('data-consent-reopen')) offenders.push(`${rel}: the footer has no Cookie settings control`);
    if ((block.match(/data-ask-ai="/g) || []).length !== FOOTER_ASSISTANTS.length) offenders.push(`${rel}: the footer is missing an assistant link`);
    if (!block.includes(COSTA_BRIDGE.href)) offenders.push(`${rel}: the footer is missing the Costa Bridge badge`);
    // The contact details are a fact about the business, not decoration.
    for (const [label, value] of [['phone', FOOTER_CONTACT.phone], ['email', FOOTER_CONTACT.email]]) {
      if (!block.includes(value)) offenders.push(`${rel}: footer is missing the ${label} ${value}`);
    }
  }

  if (offenders.length) {
    fail('dist', `${offenders.length} page(s) carry a footer that is not the one in `
      + `scripts/lib/site_footer.mjs: ${offenders.slice(0, 4).join('; ')}.`);
  }
}

let consentLayerChecked = 0;

// The consent banner sits above every other fixed layer.
//
// It shipped at z-index 9000 while the property pages' sticky mobile CTA bar
// sits at 30100, both pinned to the bottom of the screen. On a phone the
// banner was visible but its accept and reject buttons were painted
// underneath that bar, so the only way to answer the banner was to guess
// where the buttons were. Nothing failed: the markup was correct, the text
// was readable, and only the controls were covered.
{
  const cssDir = path.join(root, 'assets', 'liora');
  const files = fs.existsSync(cssDir)
    ? fs.readdirSync(cssDir).filter((f) => f.endsWith('.css'))
    : [];
  const layers = [];
  let bannerLayer = null;
  for (const file of files) {
    const css = fs.readFileSync(path.join(cssDir, file), 'utf8');
    // Rule blocks, shallow: a selector followed by declarations with no
    // nested braces. That misses rules inside @media, so strip the at-rule
    // wrappers first and let their contents be scanned as ordinary blocks.
    const flat = css.replace(/@media[^{]*\{/g, '').replace(/@supports[^{]*\{/g, '');
    for (const m of flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const [, selector, body] = m;
      if (!/position\s*:\s*fixed/.test(body)) continue;
      const z = /z-index\s*:\s*(-?\d+)/.exec(body);
      if (!z) continue;
      const entry = { selector: selector.trim().replace(/\s+/g, ' '), z: Number(z[1]), file };
      if (entry.selector.includes('.nueva-consent')) {
        if (!bannerLayer || entry.z > bannerLayer.z) bannerLayer = entry;
      } else {
        layers.push(entry);
      }
    }
  }
  if (!bannerLayer) {
    fail('assets/liora', 'the consent banner has no fixed-position z-index, so nothing '
      + 'guarantees its buttons are not painted under another fixed layer.');
  } else {
    const over = layers.filter((entry) => entry.z >= bannerLayer.z);
    consentLayerChecked = layers.length + 1;
    if (over.length) {
      fail('assets/liora', `${over.length} fixed layer(s) sit at or above the consent banner's `
        + `z-index (${bannerLayer.z}), which can cover its accept and reject buttons: `
        + `${over.slice(0, 3).map((e) => `${e.selector} ${e.z} in ${e.file}`).join('; ')}.`);
    }
  }
}

let blockingCssChecked = 0;

// No stylesheet from another origin blocks the first paint.
//
// Leaflet's CSS did, on all 30 property pages, for a map that is the fifth
// section down: a DNS lookup and a TLS handshake to unpkg.com before anything
// could be painted. It now loads with the media="print" swap the site already
// uses for its own below-the-fold CSS, and the map container is a fixed 600px
// so nothing above it can move when the styles arrive.
//
// The noscript fallback is a blocking link by design -- it only runs where the
// swap cannot -- so noscript blocks are cut out before looking.
{
  const offenders = [];
  const firstPartyOffenders = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== 'assets') walk(full); continue; }
      if (!entry.name.endsWith('.html')) continue;
      const head = fs.readFileSync(full, 'utf8').split('</head>')[0]
        .replace(/<noscript>[\s\S]*?<\/noscript>/gi, ' ');
      for (const m of head.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/gi)) {
        const tag = m[0];
        if (/\bmedia=/.test(tag)) continue;
        const href = /href="([^"]+)"/.exec(tag)?.[1] || '';
        if (/^https?:\/\//i.test(href)) {
          offenders.push(`${path.relative(dist, full)}: ${href.slice(0, 46)}`);
          continue;
        }
        // First-party stylesheets block too. nueva-consent.css was 4.4 KB at
        // the tail of the critical chain -- ~220 ms on the homepage -- for a
        // banner most visits never see; it is inlined now. The five below are
        // the page layout itself and block by design, so a stylesheet that is
        // not one of them has been added to the critical path and should
        // either join this list deliberately or be inlined.
        // nueva-property-v2.css is the template project page's own stylesheet; it takes
        // liora-property.css's place on those pages and blocks for the same reason.
        // nueva-signature.css is the whole look of a signature project page (its
        // hero, its palette, its type); unstyled for a frame, that page is a
        // different page, so it blocks like the project stylesheet does.
        const BLOCKING_BY_DESIGN = ['liora-pages.css', 'liora-property.css',
          'nueva-location-map.css', 'liora-rtl.css', 'liora-compare.css', 'nueva-signature.css',
          'nueva-majolica.css', 'nueva-tyrian.css', 'nueva-versace.css', 'nueva-bentley.css',
          'nueva-marea.css', 'nueva-tierraviva.css',
          'nueva-property-v2.css'];
        const name = href.split('?')[0].split('/').pop();
        if (name && !BLOCKING_BY_DESIGN.includes(name)) {
          firstPartyOffenders.push(`${path.relative(dist, full)}: ${name}`);
        }
      }
      blockingCssChecked += 1;
    }
  };
  if (fs.existsSync(dist)) walk(dist);
  if (offenders.length) {
    fail('dist', `${offenders.length} page(s) block the first paint on a third-party `
      + `stylesheet: ${[...new Set(offenders)].slice(0, 3).join('; ')}.`);
  }
  if (firstPartyOffenders.length) {
    fail('dist', `${firstPartyOffenders.length} page(s) block the first paint on a first-party `
      + `stylesheet that is not one of the five that block by design: `
      + `${[...new Set(firstPartyOffenders)].slice(0, 3).join('; ')}. Inline it, give it the `
      + `media="print" swap, or add it to BLOCKING_BY_DESIGN on purpose.`);
  }
}

let layoutReadChecked = 0;

// No script reads a layout property at module top level.
//
// nueva-tracking.js cached window.innerWidth there to keep the read out of the
// payload builder. The file is deferred, so top level is before the first
// layout, and the read made the browser lay out the whole document on the
// critical path: 34ms of forced reflow in Lighthouse. Moving a read is not the
// same as removing it -- at top level it is at its most expensive.
//
// A brace is treated as opening a function when its line mentions `function`
// or `=>`, which is rough but enough to tell "runs at parse" from "runs when
// something calls it".
{
  const LAYOUT = /\b(innerWidth|innerHeight|offsetWidth|offsetHeight|offsetTop|offsetLeft|clientWidth|clientHeight|scrollWidth|scrollHeight|scrollTop|getBoundingClientRect|getComputedStyle)\b/;
  const assetsDir = path.join(root, 'assets', 'liora');
  const offenders = [];
  if (fs.existsSync(assetsDir)) {
    for (const name of fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'))) {
      const source = fs.readFileSync(path.join(assetsDir, name), 'utf8');
      const lines = source.split('\n');
      const stack = [];
      // An IIFE wrapper runs immediately, so its body is parse-time code even
      // though it sits inside a function. Every file here is wrapped in one,
      // and counting it as a function made this guard pass a deliberate break.
      const wrapped = /^\s*(?:\/\/[^\n]*\n|\s)*\(\s*(?:function\b|\(\s*\)\s*=>)/.test(source);
      let functionDepth = wrapped ? -1 : 0;
      lines.forEach((raw, index) => {
        const line = raw.replace(/\/\/.*$/, '');
        if (functionDepth <= 0 && LAYOUT.test(line)) {
          offenders.push(`${name}:${index + 1}: ${line.trim().slice(0, 46)}`);
        }
        const opensFunction = /function|=>/.test(line);
        for (const ch of line) {
          if (ch === '{') { stack.push(opensFunction); if (opensFunction) functionDepth += 1; }
          else if (ch === '}') { if (stack.pop()) functionDepth -= 1; }
        }
      });
      layoutReadChecked += 1;
    }
  }
  if (offenders.length) {
    fail('assets/liora', `${offenders.length} script(s) read a layout property at top level, `
      + `which forces a reflow before the first paint: ${offenders.slice(0, 3).join('; ')}.`);
  }
}

let englishLeakChecked = 0;

// A visible string that is byte-identical to the English page's is untranslated
// -- unless it is a phone number, an address or a project name, which are
// identical on purpose. Requiring two English function words separates them.
//
// The word list is the part that needs care: "for" is Norwegian, "over" is
// Dutch, "to" and "on" are Polish, "in" is German. A first pass with those
// included reported eleven perfectly good Norwegian sentences. Only words that
// exist in no target language are listed here.
{
  const SCRIPT_TAG = /<(script|style)\b[\s\S]*?<\/\1>/gi;
  const VISIBLE = /<(a|button|li|p|h[1-6]|dt|dd|td|th|figcaption|blockquote)\b[^>]*>([^<]{8,300})<\/\1>/gi;
  const ENGLISH = /\b(the|and|with|your|what|which|from|you|are|than|into|more|each|every|of|it|not|this|that|these|those|have|has|been|will|would|should|about|where|when|why|how|buying|homes|prices|before|after|explore|happens|next|read|learn)\b/gi;
  // A long string needs two English words to outweigh a coincidence; a two- or
  // three-word button label has room for only one. "What Happens Next" sat on
  // the thank-you page in all nine locales because its row was keyed to an h3
  // and the heading had since become an h2.
  const decode = (t) => t.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  const visibleStrings = (file) => {
    const html = fs.readFileSync(file, 'utf8').replace(SCRIPT_TAG, ' ');
    const out = new Set();
    for (const m of html.matchAll(VISIBLE)) {
      const text = decode(m[2]);
      if (text.split(' ').length >= 2) out.add(text);
    }
    return out;
  };
  const locales = fs.readdirSync(dist, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^[a-z]{2}$/.test(e.name)).map((e) => e.name);
  const offenders = [];
  for (const name of fs.readdirSync(dist).filter((f) => f.endsWith('.html'))) {
    const english = visibleStrings(path.join(dist, name));
    if (!english.size) continue;
    for (const locale of locales) {
      const file = path.join(dist, locale, name);
      if (!fs.existsSync(file)) continue;
      englishLeakChecked += 1;
      for (const text of visibleStrings(file)) {
        if (!english.has(text)) continue;
        // A project's public name is the same in every locale on purpose, and
        // "Almendro Homes" holds one of the listed English words.
        if (projectNames.has(text)) continue;
        const words = text.split(' ').length;
        if ((text.match(ENGLISH) || []).length < (words >= 4 ? 2 : 1)) continue;
        offenders.push(`${locale}/${name}: "${text.slice(0, 44)}"`);
        break;
      }
    }
  }
  if (offenders.length) {
    fail('dist', `${offenders.length} page(s) still print English body copy: `
      + `${offenders.slice(0, 4).join('; ')}.`);
  }
}

let kickerChecked = 0;

// The h1 kicker comes from seoContext, which no one had put in a translation
// table. Every footer and guide page led its heading with English on all nine
// locales -- and where a shorter row matched part of the line, with a half
// translated one. A kicker identical to the English page's kicker is the
// signature, and a handful of one-word kickers ("Legal") are the same word in
// more than one language, so identical is only a fault when the English has
// more than one word.
{
  const kicker = /<h1\b[^>]*>\s*<span class="kicker">([\s\S]*?)<\/span>/;
  const text = (html) => {
    const m = kicker.exec(html);
    return m ? m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : null;
  };
  const locales = fs.readdirSync(dist, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^[a-z]{2}$/.test(e.name)).map((e) => e.name);
  const offenders = [];
  for (const name of fs.readdirSync(dist).filter((f) => f.endsWith('.html'))) {
    const english = text(fs.readFileSync(path.join(dist, name), 'utf8'));
    if (!english || english.split(/\s+/).length < 2) continue;
    for (const locale of locales) {
      const file = path.join(dist, locale, name);
      if (!fs.existsSync(file)) continue;
      kickerChecked += 1;
      if (text(fs.readFileSync(file, 'utf8')) === english) {
        offenders.push(`${locale}/${name}: "${english.slice(0, 40)}"`);
      }
    }
  }
  if (offenders.length) {
    fail('dist', `${offenders.length} page heading(s) still carry the English kicker: `
      + `${offenders.slice(0, 4).join('; ')}.`);
  }
}

let overlayMediaChecked = 0;

// A translated media item keeps the image it is describing.
//
// An overlay carries the translated alt and caption; src, width and height are
// not translatable, so it is tempting to leave them out. The card gallery
// builds its image list from items that have a src, so an overlay without one
// leaves the localised project with no images at all: the fullscreen button
// disappears and the gallery ships with no image manifest.
//
// The card check catches this only where a card shows more than one image.
// Here it is caught directly, and for every project.
{
  const offenders = [];
  const projectsDir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(projectsDir)) {
    for (const dir of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, dir, 'project.json');
      if (!fs.existsSync(file)) continue;
      let project;
      try { project = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
      const english = project.media?.items || [];
      if (!english.length) continue;
      for (const [locale, overlay] of Object.entries(project.i18n || {})) {
        const items = overlay.media?.items;
        if (!Array.isArray(items) || !items.length) continue;
        overlayMediaChecked += 1;
        if (items.length !== english.length) {
          offenders.push(`${dir} [${locale}]: ${items.length} media items against ${english.length}`);
          continue;
        }
        const missing = items.filter((item) => item && typeof item === 'object' && !item.src).length;
        if (missing) offenders.push(`${dir} [${locale}]: ${missing} media item(s) with no src`);
      }
    }
  }
  if (offenders.length) {
    fail('content/liora-projects', `${offenders.length} overlay media list(s) lost the image they `
      + `describe: ${offenders.slice(0, 3).join('; ')}.`);
  }
}

let overlayFloorChecked = 0;

// A project may hand-write its floor labels in the i18n overlay instead of
// letting FLOOR_PARTS translate them. When the English floor is a plain
// FLOOR_PARTS key, the two must say the same thing: otherwise the same floor
// reads "Erster Stock" on one project and "Erstes Obergeschoss" on the next,
// which is what 24 units did. An overlay that adds to the label -- "Segunda
// planta y solárium" -- is saying something the key does not cover and is left
// alone.
{
  const CONJUNCTION = /\s+(?:y|e|et|und|en|i|oraz|och|og)\s+/i;
  const collectFloors = (node, acc) => {
    if (Array.isArray(node)) { node.forEach((n) => collectFloors(n, acc)); return acc; }
    if (node && typeof node === 'object') {
      if (typeof node.floor === 'string') acc.push(node.floor);
      Object.values(node).forEach((n) => collectFloors(n, acc));
    }
    return acc;
  };
  const projectsDir = path.join(root, 'content', 'liora-projects');
  const offenders = [];
  if (fs.existsSync(projectsDir)) {
    for (const dir of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, dir, 'project.json');
      if (!fs.existsSync(file)) continue;
      let project;
      try { project = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
      const english = collectFloors(project, []);
      for (const [locale, overlay] of Object.entries(project.i18n || {})) {
        const translated = collectFloors(overlay, []);
        for (let i = 0; i < Math.min(english.length, translated.length); i += 1) {
          const part = FLOOR_PARTS[String(english[i]).trim().toLowerCase()];
          if (!part?.[locale]) continue;
          const value = String(translated[i]).trim();
          if (CONJUNCTION.test(value) || value.includes(',') || value.includes('&')) continue;
          overlayFloorChecked += 1;
          if (value.toLocaleLowerCase() !== part[locale].toLocaleLowerCase()) {
            offenders.push(`${dir} [${locale}]: "${value}" vs FLOOR_PARTS "${part[locale]}"`);
          }
        }
      }
    }
  }
  if (offenders.length) {
    fail('content/liora-projects', `${offenders.length} overlay floor label(s) disagree with `
      + `FLOOR_PARTS: ${[...new Set(offenders)].slice(0, 4).join('; ')}.`);
  }
}

let floorSegmentCaseChecked = 0;

// FLOOR_PARTS stores every part as a standalone label, so each one is
// capitalised. localizedUnitFloor glues parts together with ", " and " & ", and
// only the first one still starts a phrase -- "Parter, poziom ogrodu", not
// "Parter, Poziom Ogrodu". German capitalises nouns in any position and Arabic
// is caseless, so both are exempt. A few parts start with a name rather than a
// noun and keep their capital wherever they sit.
function checkFloorSegmentCase() {
  const NOUN_CASE = new Set(['de', 'ar']);
  const PROPER = /^(?:Sky|Premium|Deluxe|Superior)\b/;
  const locales = fs.readdirSync(dist, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^[a-z]{2}$/.test(e.name) && !NOUN_CASE.has(e.name))
    .map((e) => e.name);
  const offenders = [];
  for (const locale of locales) {
    const parts = [...new Set(Object.values(FLOOR_PARTS)
      .map((row) => row[locale])
      .filter((v) => v && !PROPER.test(v) && v[0] !== v[0].toLocaleLowerCase()))];
    if (!parts.length) continue;
    const pattern = new RegExp(
      `(?:,\\s|\\s&(?:amp;)?\\s)(${parts.map((v) => v.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')).join('|')})\\b`,
      'g');
    const dir = path.join(dist, locale);
    for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.html'))) {
      const file = path.join(dir, name);
      const html = fs.readFileSync(file, 'utf8');
      // Only the unit table's own cells. The same words appear in prose and in
      // type lists ("Appartements, penthouses & duplex") where a capital is
      // somebody else's decision, not this assembly's.
      const cells = [...html.matchAll(/<(?:td|dd)\b[^>]*>([^<]*)</g)].map((c) => c[1]).join('\n');
      for (const m of cells.matchAll(pattern)) {
        offenders.push(`${path.relative('dist', file)}: "${m[0].trim()}"`);
        break;
      }
    }
    floorSegmentCaseChecked += parts.length;
  }
  if (offenders.length) {
    fail('dist', `${offenders.length} floor label(s) capitalise a segment that does not `
      + `start the phrase: ${[...new Set(offenders)].slice(0, 4).join('; ')}.`);
  }
}

checkFloorSegmentCase();

let overlayCaseChecked = 0;

// One capitalisation per word inside the per-project i18n overlays.
//
// The Title Case check above reads the translation tables. It never saw the
// thirty project overlays, where Polish had drifted into two conventions for
// the same label: "Pierwsze piętro, Blok 2" against "Pierwsze Piętro, Budynek
// A1", "Warunki Płatności" against ordinary sentence case elsewhere.
//
// Scoped to structural words -- floor, building, block, level, phase, and the
// payment-stage vocabulary. Those are never proper nouns, so a capital on one
// and not the other is always drift.
//
// The first version of this check compared every word that appeared both ways
// and found 259, most of them legitimate: "Golf" in Golf Valley against golf
// the sport is two correct spellings of two different things. A defined
// vocabulary is narrower than the problem but it is right, which the general
// version was not.
{
  const projectsDir = path.join(root, 'content', 'liora-projects');
  const CASED = ['es', 'fr', 'nl', 'pl', 'sv', 'no'];
  const STRUCTURAL = new Set([
    'piętro', 'parter', 'blok', 'budynek', 'poziom', 'klatka', 'faza', 'etap',
    'płatności', 'umowa', 'umowie', 'odbiorze', 'budowy', 'sypialniami', 'ogrodem',
    'planta', 'bloque', 'edificio', 'fase', 'nivel', 'construcción', 'dormitorios',
    'étage', 'bâtiment', 'bloc', 'niveau', 'chambres',
    'verdieping', 'gebouw', 'bouwnummer', 'slaapkamers',
    'våning', 'huset', 'etapp', 'sovrum', 'byggnad',
    'etasje', 'bygg', 'trinn', 'soverom'
  ]);
  const seen = new Map();
  if (fs.existsSync(projectsDir)) {
    for (const dir of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, dir, 'project.json');
      if (!fs.existsSync(file)) continue;
      let project;
      try { project = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
      for (const locale of CASED) {
        const overlay = project.i18n?.[locale];
        if (!overlay) continue;
        const walk = (node) => {
          if (typeof node === 'string') {
            if (node.length > 58 || node.includes('<')) return;
            for (const match of node.matchAll(/\p{L}{3,}/gu)) {
              const word = match[0];
              if (!STRUCTURAL.has(word.toLowerCase())) continue;
              // En satsinledning stavas med versal oavsett register, så "Fase 1 / Etap 2"
              // och "aktuell fase" är två korrekta stavningar av samma ord. Räkna bara
              // förekomster mitt i en fras.
              const before = node.slice(0, match.index).replace(/\s+$/, '');
              if (!before || /[/:.;—–|]$/.test(before)) continue;
              // "Fase 1", "Etap II" är etappens egennamn; "aktuell fase" är substantivet.
              const after = node.slice(match.index + word.length).trimStart();
              if (/^(?:\d|[IVX]+\b)/.test(after)) continue;
              const key = `${locale}:${word.toLowerCase()}`;
              if (!seen.has(key)) seen.set(key, { upper: null, lower: null });
              const bucket = seen.get(key);
              if (word[0] === word[0].toUpperCase()) bucket.upper = bucket.upper || `${dir}: "${node}"`;
              else bucket.lower = bucket.lower || `${dir}: "${node}"`;
            }
            return;
          }
          if (Array.isArray(node)) { node.forEach(walk); return; }
          if (node && typeof node === 'object') Object.values(node).forEach(walk);
        };
        walk(overlay);
      }
    }
  }
  const conflicts = [];
  for (const [key, bucket] of seen) {
    overlayCaseChecked += 1;
    if (bucket.upper && bucket.lower) {
      conflicts.push(`${key.split(':')[1]} — ${bucket.upper.slice(0, 44)} vs ${bucket.lower.slice(0, 44)}`);
    }
  }
  if (conflicts.length) {
    fail('content/liora-projects', `${conflicts.length} word(s) are capitalised inconsistently inside `
      + `the project overlays: ${conflicts.slice(0, 3).join('; ')}.`);
  }
}

let stickyOffsetChecked = 0;

// A sticky bar's offset is derived from the header height, never restated.
//
// This bug has now appeared three times in three components. The header is
// 59px below 1121px and 89px above it, and each time someone wrote the number
// instead of the variable, the bar stuck at the wrong place on one breakpoint
// and the page scrolled through the gap behind it. The breadcrumb bar was
// fixed once with a comment explaining exactly this; the project nav and the
// legal sidebar still had 76px and 106px hardcoded.
//
// Only position: sticky is checked. The language panel is position: fixed and
// is offset from the control it hangs off, not from the header, so a literal
// there is correct.
//
// The first version of this only read blocks that declared position: sticky
// themselves, so it passed a fourth instance of the same bug: a media query
// that set nothing but `top: 66px` on .project-nav, overriding the correct
// base rule underneath it. The section tabs then stuck 7px below a 59px
// header on every phone, and the page scrolled through the strip. A rule is
// now judged by the selector it targets, wherever that rule sits.
{
  const cssDir = path.join(root, 'assets', 'liora');
  const offenders = [];
  const rules = [];
  const sticky = new Set();
  if (fs.existsSync(cssDir)) {
    for (const name of fs.readdirSync(cssDir).filter((f) => f.endsWith('.css'))) {
      const css = fs.readFileSync(path.join(cssDir, name), 'utf8');
      // Drop comments first: they sit between a rule's closing brace and the
      // next selector, so they land inside the selector capture and stop it
      // matching the same selector written bare somewhere else. Then drop the
      // at-rule wrappers so their contents read as ordinary rules; a media
      // query is exactly where the overriding literal hides.
      const flat = css
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/@(?:media|supports|container)[^{]*\{/g, '');
      for (const match of flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const selectors = match[1].split(',').map((s) => s.trim()).filter(Boolean);
        const body = match[2];
        if (!selectors.length) continue;
        rules.push({ name, selectors, body });
        if (/position\s*:\s*sticky/.test(body)) selectors.forEach((s) => sticky.add(s));
      }
    }
  }
  for (const rule of rules) {
    const targets = rule.selectors.filter((s) => sticky.has(s));
    if (!targets.length) continue;
    stickyOffsetChecked += 1;
    const top = rule.body.match(/(?<![-\w])top\s*:\s*(\d+)px/);
    if (top && top[1] !== '0') {
      offenders.push(`${rule.name}: "${targets[0].slice(0, 40)}" top: ${top[1]}px`);
    }
  }
  if (offenders.length) {
    fail('assets/liora', `${offenders.length} sticky rule(s) hardcode an offset instead of deriving it `
      + `from --nueva-header-h, so they sit wrong on one breakpoint: ${offenders.slice(0, 3).join('; ')}.`);
  }
}

let titleLeadChecked = 0;

// The query leads a title, not the brand.
//
// Every page type on the site already did this -- "Where to Buy in Casares",
// "106 New-Build Apartments & Penthouses in Estepona", "How to Buy a
// New-Build in Spain". The ten homepages were the exception and opened with
// "Nueva Living |", spending the most valuable characters in the tag on the
// one thing that appears in the result regardless: on a brand query Google
// matches the name wherever it sits, and on a category query those leading
// characters are the whole point.
{
  const distRoot = path.join(root, 'dist');
  const offenders = [];
  for (const file of fs.existsSync(distRoot) ? everyHtmlFile(distRoot) : []) {
    const html = fs.readFileSync(file, 'utf8');
    if (/<meta name="robots" content="[^"]*noindex/i.test(html)) continue;
    const title = html.match(/<title>([\s\S]*?)<\/title>/);
    if (!title) continue;
    titleLeadChecked += 1;
    const text = title[1].replace(/&amp;/g, '&').trim();
    if (/^Nueva Living/i.test(text)) offenders.push(path.relative(distRoot, file));
  }
  if (offenders.length) {
    fail('dist', `${offenders.length} page title(s) open with the brand rather than the query: `
      + `${offenders.slice(0, 4).join(', ')}`
      + `${offenders.length > 4 ? `, …and ${offenders.length - 4} more` : ''}.`);
  }
}

let h1VisibilityChecked = 0;

// Nothing inside an h1 may be hidden with display: none.
//
// The hero eyebrow's place-name was hidden below 768px, which is a reasonable
// layout decision and a bad indexing one: Google crawls mobile-first, so the
// h1 it actually indexed on all ten homepages had no geography in it at all.
// On the locale pages that meant losing "Costa del Sol" from the heading
// entirely, on a site that sells nothing anywhere else.
//
// Clipping keeps the words in the rendered text and in the accessibility tree
// while taking the same zero space, so the rule is: hide it however you like,
// but not with display: none, and not inside the h1.
{
  const distRoot = path.join(root, 'dist');
  const cssDir = path.join(root, 'assets', 'liora');
  if (fs.existsSync(distRoot) && fs.existsSync(cssDir)) {
    const insideH1 = new Set();
    for (const file of everyHtmlFile(distRoot)) {
      const html = fs.readFileSync(file, 'utf8');
      for (const h1 of html.matchAll(/<h1[\s\S]*?<\/h1>/g)) {
        for (const cls of h1[0].matchAll(/class="([^"]+)"/g)) {
          for (const name of cls[1].split(/\s+/)) if (name) insideH1.add(name);
        }
      }
    }
    h1VisibilityChecked = insideH1.size;
    const offenders = [];
    const sources = fs.readdirSync(cssDir).filter((f) => f.endsWith('.css'))
      .map((f) => [f, fs.readFileSync(path.join(cssDir, f), 'utf8')]);
    // A naive /([^{}]+)\{([^}]*)\}/ reads an @media block as one rule whose
    // selector is the @media query itself, so the rule inside it never gets
    // its selector examined -- which is exactly where this bug lived. Walk the
    // braces instead and collect selector/body pairs at any nesting depth.
    const rules = (css) => {
      const out = [];
      let depth = 0, start = 0;
      const stack = [];
      for (let i = 0; i < css.length; i += 1) {
        if (css[i] === '{') {
          stack.push(css.slice(start, i).trim());
          depth += 1; start = i + 1;
        } else if (css[i] === '}') {
          const selector = stack.pop();
          if (selector && !selector.startsWith('@')) out.push([selector, css.slice(start, i)]);
          depth -= 1; start = i + 1;
        }
      }
      return out;
    };
    for (const [name, css] of sources) {
      for (const rule of rules(css)) {
        if (!/display\s*:\s*none/.test(rule[1])) continue;
        // Only selector parts that target the element itself. Hiding a
        // ::before or ::after removes decoration, not text.
        const parts = rule[0].split(',').map((x) => x.trim()).filter((x) => !x.includes('::'));
        for (const cls of insideH1) {
          if (parts.some((part) => part.includes(`.${cls}`))) {
            offenders.push(`${name}: "${rule[0].trim().slice(0, 46)}"`);
            break;
          }
        }
      }
    }
    if (offenders.length) {
      fail('assets/liora', `${offenders.length} CSS rule(s) hide something inside an h1 with `
        + `display: none, which removes it from the heading Google indexes: `
        + `${offenders.slice(0, 3).join('; ')}.`);
    }
  }
}

let bannedTermChecked = 0;

// One concept, two words in the same language, and the wrong one winning.
//
// Swedish carried six of these. "Utvecklaren" for the developer -- which in
// Swedish is the person who writes software -- stood beside the correct
// "byggherren" 491 times (the locked word was later changed to "exploatör";
// the review-notes table is the authority, not this comment). "Solarium", which in Swedish is a tanning bed, stood
// beside the correct "solterrass" 180 times. "Grindat" is not a Swedish word at
// all. Two changed the meaning outright: "takvåningar i souterrängplan" said
// penthouses in the basement, and "andrahandsförsäljning" names subletting
// rather than a resale, in the very passage explaining the difference from a
// new build.
//
// No existing check could see any of it, because every individual string was
// well-formed and the pair only disagrees when you read both. What makes the
// decision checkable is that it is written down: each review-notes.md has a
// locked-terminology table with a "do not use" column, so this reads that
// column per language and holds the content to it. The authority is the note a
// human reads, not a list kept here.
{
  const review = path.join(root, 'translation-review');
  if (fs.existsSync(review)) {
    for (const locale of fs.readdirSync(review)) {
      const notes = path.join(review, locale, 'review-notes.md');
      if (!fs.existsSync(notes)) continue;
      const banned = new Map();   // term -> the word to use instead
      for (const line of fs.readFileSync(notes, 'utf8').split('\n')) {
        const cells = line.split('|').map((cell) => cell.trim());
        if (cells.length < 5) continue;
        const use = cells[2].replace(/\*\*/g, '');
        for (const term of cells[3].split(',').map((t) => t.trim())) {
          // "—" is the column's way of saying nothing is forbidden here.
          if (!term || term === '—' || /^use\b/i.test(term)) continue;
          banned.set(term.toLowerCase(), use);
        }
      }
      if (!banned.size) continue;
      const found = new Map();
      for (const slug of fs.readdirSync(path.join(root, 'content', 'liora-projects'))) {
        const file = path.join(root, 'content', 'liora-projects', slug, 'project.json');
        if (!fs.existsSync(file)) continue;
        const overlay = (JSON.parse(fs.readFileSync(file, 'utf8')).i18n || {})[locale];
        if (!overlay) continue;
        // Identifiers are not copy: media categories, unit references and asset
        // paths are keys that happen to be words, and translating one breaks a
        // lookup rather than helping a reader.
        // String VALUES only. Stringifying the object searches its key names
        // too, and the keys are English -- "availability", "bedrooms" -- so a
        // banned English word matched every project on the structure rather
        // than on a word any reader sees. The first version of this check did
        // exactly that and accused all 58 projects in all nine languages.
        const IDENTIFIER_KEYS = new Set(['category', 'reference', 'src', 'srcset', 'id', 'slug', 'href']);
        const texts = [];
        const collect = (node, key) => {
          if (typeof node === 'string') {
            if (!IDENTIFIER_KEYS.has(key) && !node.includes('assets/')) texts.push(node);
          } else if (Array.isArray(node)) {
            node.forEach((item) => collect(item, key));
          } else if (node && typeof node === 'object') {
            for (const [name, value] of Object.entries(node)) collect(value, name);
          }
        };
        collect(overlay);
        const copy = texts.join('\n');
        for (const [term, use] of banned) {
          bannedTermChecked += 1;
          if (!new RegExp(`(?<![\\p{L}])${term}`, 'iu').test(copy)) continue;
          if (!found.has(term)) found.set(term, { use, slugs: [] });
          found.get(term).slugs.push(slug);
        }
      }
      for (const [term, { use, slugs }] of found) {
        fail(`content/liora-projects/*/project.json (${locale})`,
          `"${term}" is listed as do-not-use in translation-review/${locale}/review-notes.md, `
          + `which settles on "${use}" -- found in ${slugs.length} project(s): ${slugs.slice(0, 3).join(', ')}.`);
      }
    }
  }
}

let discoveryStatusChecked = 0;

// A status with no entry in the string table renders as nothing at all.
//
// The status is localised by looking up `discoveryStatus.${discovery.status}`
// (first in the since-retired viewer's lib/viewing.mjs), so the project's own
// value is the key.
// Seven projects wrote "Off-Plan" where the table has "Off-plan", and the only
// consequence was a blank status on those projects in all ten languages,
// including English. The build said so -- seventy lines of
// [i18n] Missing string key -- and said it as a warning, among thousands of
// lines, on a chain that exits zero. A warning in a four-minute build log is
// not a signal; it is a place for a bug to live quietly.
//
// The key is the data, so the check reads both and needs no list of its own.
{
  const strings = path.join(root, 'content', 'i18n', 'strings.json');
  const projects = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(strings) && fs.existsSync(projects)) {
    const table = JSON.parse(fs.readFileSync(strings, 'utf8'));
    const missing = new Map();
    for (const slug of fs.readdirSync(projects)) {
      const file = path.join(projects, slug, 'project.json');
      if (!fs.existsSync(file)) continue;
      const status = (JSON.parse(fs.readFileSync(file, 'utf8')).discovery || {}).status;
      if (!status) continue;
      discoveryStatusChecked += 1;
      const key = `discoveryStatus.${status}`;
      const entry = table[key];
      // Present but short of a locale is the same blank to that one reader.
      const absent = !entry ? 'no entry' : (ATTR_LOCALES.concat('en').filter((l) => !entry[l]).join(', '));
      if (absent) {
        if (!missing.has(status)) missing.set(status, { slugs: [], absent });
        missing.get(status).slugs.push(slug);
      }
    }
    for (const [status, { slugs, absent }] of missing) {
      fail('content/i18n/strings.json',
        `discovery status "${status}" has ${absent === 'no entry' ? 'no entry' : `no value for ${absent}`} `
        + `in the string table, so ${slugs.length} project(s) show a blank status: ${slugs.slice(0, 3).join(', ')}.`);
    }
  }
}

let conversionFlagChecked = 0;

// Two conversions counted for one thing the visitor did.
//
// track(..., { conversion: true }) declares that an event means a person did
// what the site is for. The danger is not a missing flag but a second one in
// the same code path: a newsletter signup fires form_submit_success and then
// newsletter_signup_success, a shortlist send fires shortlist_send and then
// form_submit_success, so flagging either partner counts one action twice. That
// is exactly how the CRM came to report four conversions per enquiry, and a
// flag added in the wrong place rebuilds it in a place nobody is watching.
//
// So: no function may emit more than one flagged event. Attribution is by
// enclosing function, found by tracking brace depth, which is the unit a single
// visitor action is handled in here.
{
  const file = path.join(root, 'assets', 'liora', 'liora-conversion.js');
  if (fs.existsSync(file)) {
    const code = fs.readFileSync(file, 'utf8');
    const functions = [];   // { name, depth } stack of open function bodies
    const flagged = new Map();
    let depth = 0;
    for (const line of code.split('\n')) {
      const declaration = line.match(/function\s+([A-Za-z_$][\w$]*)\s*\(/);
      if (declaration) functions.push({ name: declaration[1], depth });
      if (/\bconversion:\s*true\b/.test(line)) {
        const event = line.match(/track\(\s*'([a-z_]+)'/)
          || code.slice(0, code.indexOf(line)).match(/track\(\s*'([a-z_]+)'[^;]*$/);
        const owner = functions.length ? functions[functions.length - 1].name : '(top level)';
        conversionFlagChecked += 1;
        if (!flagged.has(owner)) flagged.set(owner, []);
        flagged.get(owner).push(event ? event[1] : 'an event');
      }
      depth += (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
      while (functions.length && depth <= functions[functions.length - 1].depth) functions.pop();
    }
    for (const [owner, events] of flagged) {
      if (events.length > 1) {
        fail('assets/liora/liora-conversion.js',
          `${owner}() flags ${events.length} events as conversions, so one thing the visitor did is `
          + `counted ${events.length} times: ${events.join(', ')}. Flag the one that confirms the `
          + `action and leave the rest unflagged.`);
      }
    }
  }
}

let eventNameChecked = 0;

// An event mapped to a conversion that nothing on the site ever sends.
//
// nueva-tracking.js maps site events onto Meta's standard events and Google
// Ads conversion labels. Those two tables name events; the events themselves
// are emitted somewhere else entirely -- track() in liora-conversion.js and
// nueva-shortlist.js for the business events, send() inside nueva-tracking.js
// for the engagement ones. Nothing has ever connected the two, so a rename at
// an emission site would leave a mapping pointing at a name no longer sent,
// and the symptom is a conversion that simply never fires.
//
// The CRM's own guard reads this repository for the list of names it should be
// counting, which makes the emission sites an authority another repository now
// depends on. One more reason for them to be checkable from here.
//
// Collect literals from anywhere in the argument list rather than the first
// position: shortlist_add is emitted as track(added ? 'shortlist_add' : ...),
// and a scan that only reads argument one misses it and reports a mapping as
// dead when it is live.
{
  const emitted = new Set();
  const dir = path.join(root, 'assets', 'liora');
  if (fs.existsSync(dir)) {
    for (const name of fs.readdirSync(dir).filter((file) => file.endsWith('.js'))) {
      const code = fs.readFileSync(path.join(dir, name), 'utf8');
      for (const call of code.matchAll(/\b(?:track|send)\(([^;]*?)\)/g)) {
        for (const literal of call[1].matchAll(/['"]([a-z][a-z0-9_]{2,})['"]/g)) emitted.add(literal[1]);
      }
    }
  }
  const tracking = path.join(dir, 'nueva-tracking.js');
  if (emitted.size && fs.existsSync(tracking)) {
    const code = fs.readFileSync(tracking, 'utf8');
    for (const table of ['META_EVENTS', 'ADS_CONVERSIONS']) {
      const start = code.indexOf(`const ${table} = {`);
      if (start < 0) continue;
      const body = code.slice(start, code.indexOf('};', start));
      const unsent = [];
      for (const key of body.matchAll(/^\s{4}([a-z][a-z0-9_]*):/gm)) {
        eventNameChecked += 1;
        if (!emitted.has(key[1])) unsent.push(key[1]);
      }
      if (unsent.length) {
        fail('assets/liora/nueva-tracking.js',
          `${table} maps ${unsent.length} event(s) that nothing on the site sends, so the conversion `
          + `can never fire: ${unsent.join(', ')}.`);
      }
    }
  }
}

let leadFieldChecked = 0;

// Every field the browser sends has to be named by the function that forwards it.
//
// buildLeadPayload() in liora-conversion.js composes what leaves the browser.
// nueva-lead.js then builds its own object field by field, so anything it does
// not name is dropped on the floor without an error, a log line or a changed
// status code. referral_code shipped that way: the browser sent it from the
// first day, the function received it, and it stopped there. It was only
// noticed because the code is also mirrored into `message`, which arrived --
// so the belt caught what the braces dropped.
//
// A forwarder that enumerates its fields needs every new one added twice. This
// is the check that says so out loud.
{
  const browser = path.join(root, 'assets', 'liora', 'liora-conversion.js');
  const forwarder = path.join(root, 'netlify', 'functions', 'nueva-lead.js');
  // fields the forwarder deliberately does not pass on, with the reason
  const NOT_FORWARDED = new Set([
    'honeypot',        // a filled honeypot is dropped here on purpose
  ]);
  if (fs.existsSync(browser) && fs.existsSync(forwarder)) {
    const source = fs.readFileSync(browser, 'utf8');
    const start = source.indexOf('return compactPayload({');
    const body = start < 0 ? '' : source.slice(start, source.indexOf('});', start));
    const sent = [...body.matchAll(/^\s{6}([a-z_][a-z0-9_]*):/gm)].map((m) => m[1]);
    const forwarded = fs.readFileSync(forwarder, 'utf8');
    const missing = [];
    for (const field of sent) {
      if (NOT_FORWARDED.has(field)) continue;
      leadFieldChecked += 1;
      if (!new RegExp(`\\blead\\.${field}\\b`).test(forwarded)) missing.push(field);
    }
    if (missing.length) {
      fail('netlify/functions/nueva-lead.js',
        `${missing.length} field(s) the browser puts in the lead payload are never read by the `
        + `function that forwards it, so they are dropped silently: ${missing.join(', ')}.`);
    }
  }
}

let scriptSkeletonChecked = 0;

// A translation entry rewrote an identifier inside an inline script.
//
// `Message` is a find string, so `form.dataset.successMessage` became
// successNachricht, successWiadomość, successMeddelande, successMensaje and
// six more. Every one of those is valid JavaScript referring to nothing, so
// the parse check above passed and nine languages silently showed an empty
// confirmation after a successful registration.
//
// Translation belongs in string literals. So: strip the literals, the
// comments and the whitespace, and what remains -- the code itself -- must be
// byte-identical to the English page's. Anything else means the find/replace
// pass reached past the text and into the program.
{
  const skeleton = (code) => code
    // order matters: comments first, then each quoting style
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
    .replace(/`(?:[^`\\]|\\[\s\S])*`/g, '`S`')
    .replace(/'(?:[^'\\\n]|\\[\s\S])*'/g, "'S'")
    .replace(/"(?:[^"\\\n]|\\[\s\S])*"/g, '"S"')
    .replace(/\s+/g, '');
  // Only real scripts: ld+json is data, and its keys are translated on purpose.
  const inline = (html) => [...html.matchAll(/<script\b(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(([, attrs]) => {
      const type = /\btype\s*=\s*["']([^"']+)["']/.exec(attrs);
      return !type || /javascript|module/i.test(type[1]);
    })
    .map((match) => match[2])
    .filter((code) => code.trim());
  const offenders = [];
  const distRoot = path.join(root, 'dist');
  if (fs.existsSync(distRoot)) {
    for (const file of everyHtmlFile(distRoot)) {
      const relative = path.relative(distRoot, file);
      if (!/^[a-z]{2}\//.test(relative)) continue;
      if (!ATTR_LOCALES.includes(relative.slice(0, 2))) continue;
      const twin = path.join(distRoot, relative.slice(3));
      if (!fs.existsSync(twin)) continue;
      const mine = inline(fs.readFileSync(file, 'utf8'));
      const theirs = inline(fs.readFileSync(twin, 'utf8'));
      if (mine.length !== theirs.length) continue;   // a locale may add its own
      for (const [index, code] of mine.entries()) {
        scriptSkeletonChecked += 1;
        const a = skeleton(code);
        const b = skeleton(theirs[index]);
        if (a === b) continue;
        // report the first place they diverge, which is where the word landed
        let at = 0;
        while (at < a.length && at < b.length && a[at] === b[at]) at += 1;
        offenders.push(`${relative} script ${index}: "${b.slice(Math.max(0, at - 24), at + 16)}" became "${a.slice(Math.max(0, at - 24), at + 16)}"`);
        break;
      }
    }
  }
  if (offenders.length) {
    fail('dist',
      `${offenders.length} inline script(s) differ from the English page outside their string `
      + `literals, so a translation entry has rewritten code rather than text: `
      + `${offenders.slice(0, 2).join('; ')}`
      + `${offenders.length > 2 ? `, …and ${offenders.length - 2} more` : ''}.`);
  }
}

let offPlanTermChecked = 0;

// Off-plan is not under construction, and the guides said it was.
//
// The two are separate states with separate filters, and the project files
// were put right earlier. The shared guide and footer layer was not: Swedish
// called off-plan "projekt under uppförande" in 31 strings and Polish "na
// etapie budowy" in 51, both of which are each language's term for a building
// that is going up. One Polish string gave the game away by getting it right
// -- "na etapie projektu lub w budowie" for "off-plan or under construction"
// -- so the distinction was known and then lost.
//
// A translation of an English sentence containing "off-plan" must not reach
// for the construction word unless the English reaches for it too.
{
  const UNDER_CONSTRUCTION = {
    sv: /under uppförande|under byggnation/i,
    no: /under oppføring|under bygging/i,
    pl: /na etapie budowy|w budowie/i,
    es: /en construcción/i,
    fr: /en construction/i,
    de: /im Bau\b/i,
    nl: /in aanbouw/i,
  };
  const OFF_PLAN = {
    sv: /på ritning/i, no: /på tegning/i, pl: /etapie planu|z planu/i,
    es: /sobre plano/i, fr: /sur plan/i, de: /Off-Plan|vom Plan/i, nl: /op plan/i,
  };
  const offenders = [];
  for (const entry of allEntries) {
    const english = String(entry.find || '');
    if (!/off-plan/i.test(english)) continue;
    // When the English names both states the translation must name both too,
    // so the construction word is expected and only its absence would be odd.
    const englishAlsoBuilds = /under construction|being built/i.test(english);
    for (const [locale, builds] of Object.entries(UNDER_CONSTRUCTION)) {
      const value = entry[locale];
      if (typeof value !== 'string') continue;
      offPlanTermChecked += 1;
      if (englishAlsoBuilds) continue;
      if (builds.test(value) && !OFF_PLAN[locale].test(value)) {
        offenders.push(`${locale}: "${value.replace(/<[^>]+>/g, ' ').slice(0, 54)}…"`);
      }
    }
  }
  if (offenders.length) {
    fail('scripts/lib',
      `${offenders.length} translation(s) of an off-plan sentence use that language's words for a `
      + `building under construction, which is the other state and the other filter: `
      + `${offenders.slice(0, 3).join('; ')}`
      + `${offenders.length > 3 ? `, …and ${offenders.length - 3} more` : ''}.`);
  }
}

let diacriticChecked = 0;

// A word that appears in the same language both with and without its accent.
//
// French carried "Images de synthese" eighteen times, "de plus pres"
// seventeen and "Vue aerienne" fifteen, while the same words appeared
// correctly accented elsewhere in the same language. German had "Gebaude
// Sud" for "South Building". None of it is ambiguous -- those spellings are
// not words -- and none of it was visible to a check that only compares a
// translation against its English source.
//
// Only words listed here are checked. The general "both spellings exist"
// scan that found them cannot be a guard: Polish rezerwacja/rezerwacją is
// case, Spanish esta/está and French meuble/meublé are different words, and
// a guard that cannot tell those apart would cry wolf on correct copy.
{
  const MISSPELLED = {
    fr: ['synthese', 'pres', 'aerienne', 'aerien', 'decouvrez', 'proprietaire', 'residence', 'interieur', 'exterieur'],
    de: ['Gebaude', 'Grundstuck', 'Kuche', 'Buro', 'Gebuhren', 'Schlusselubergabe'],
    es: ['Andalucia', 'Malaga', 'jardin', 'duplex', 'solarium'],
  };
  const offenders = [];
  const projectsDir = path.join(root, 'content', 'liora-projects');
  const strings = function* (node) {
    if (typeof node === 'string') yield node;
    else if (Array.isArray(node)) { for (const v of node) yield* strings(v); }
    else if (node && typeof node === 'object') { for (const v of Object.values(node)) yield* strings(v); }
  };
  if (fs.existsSync(projectsDir)) {
    for (const slug of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, slug, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const [locale, overlay] of Object.entries(project.i18n || {})) {
        const words = MISSPELLED[locale];
        if (!words) continue;
        for (const value of strings(overlay)) {
          // Asset paths carry the project slug, and a slug is not prose:
          // assets/.../atalaya-duplex-residences is not a misspelt "dúplex".
          if (value.includes('/') || /^https?:/.test(value)) continue;
          diacriticChecked += 1;
          for (const word of words) {
            if (new RegExp(`\\b${word}\\b`).test(value)) {
              offenders.push(`${slug} ${locale}: "${word}" in "${value.slice(0, 40)}…"`);
            }
          }
        }
      }
    }
  }
  if (offenders.length) {
    fail('content/liora-projects',
      `${offenders.length} value(s) spell a word without the accent it requires, in a language that `
      + `spells it correctly elsewhere: ${offenders.slice(0, 3).join('; ')}`
      + `${offenders.length > 3 ? `, …and ${offenders.length - 3} more` : ''}.`);
  }
}

let overlayShapeChecked = 0;

// An overlay array the same length as its English twin, or the page lies.
//
// mergeOverlay merges positionally, so an overlay one element short does not
// fail -- it shifts. golden-mile-duplex-residences had four trust-dossier
// cards against five in English, in all nine languages, and from the third
// card on every title sat on the wrong body: "The furnishing package" above
// the paragraph explaining how the purchase works. The same project's second
// residence was missing its View row, so Outdoor and From slid up a line too.
//
// CLAUDE.md names this as the rule that is impossible to infer and expensive
// to discover. Discovering it cost reading a project to find out why one
// Spanish label did not match its English one, so it is a check now.
{
  const offenders = [];
  const projectsDir = path.join(root, 'content', 'liora-projects');
  const walkArrays = function* (node, trail = []) {
    if (Array.isArray(node)) {
      yield [trail, node];
      for (const [i, v] of node.entries()) yield* walkArrays(v, [...trail, i]);
    } else if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) yield* walkArrays(v, [...trail, k]);
    }
  };
  const at = (node, trail) => trail.reduce((n, k) => (n == null ? n : n[k]), node);
  if (fs.existsSync(projectsDir)) {
    for (const slug of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, slug, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const [locale, overlay] of Object.entries(project.i18n || {})) {
        for (const [trail, array] of walkArrays(overlay)) {
          const english = at(project, trail);
          if (!Array.isArray(english)) continue;
          overlayShapeChecked += 1;
          if (english.length !== array.length) {
            offenders.push(`${slug} ${locale} ${trail.join('.')}: ${english.length} vs ${array.length}`);
          }
        }
      }
    }
  }
  if (offenders.length) {
    fail('content/liora-projects',
      `${offenders.length} overlay array(s) are a different length from their English twin, so every `
      + `element after the gap renders against the wrong one: ${offenders.slice(0, 3).join('; ')}`
      + `${offenders.length > 3 ? `, …and ${offenders.length - 3} more` : ''}.`);
  }
}

let areaMeasureChecked = 0;
let leadSpamChecked = 0;

// The enquiry endpoint refuses what no person submits. Two "leads" got past
// both honeypots with a phishing message in the name fields, and the rule that
// now stops them is only worth having while it also lets every real name
// through, so the samples run on every audit.
{
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'test_lead_spam.mjs')], { encoding: 'utf8' });
  leadSpamChecked = 1;
  if (result.status !== 0) {
    fail('netlify/functions/lib/lead-spam.js', `the spam rules no longer separate spam from real enquiries: ${(result.stderr || result.stdout).trim().split('\n').slice(0, 3).join('; ')}`);
  }
}


// A built area is not a living area, and three languages said it was.
//
// The figure comes from the developer's own documents, where Spanish calls it
// "Superficie construida" -- built, walls included. German labelled it
// Wohnfläche in 70 projects, Swedish Boarea in 59, Norwegian Bruksareal in 79.
// Those are the local standards for USABLE floor area, so every home on those
// three sites read larger than it is, directly beside its price. Nothing
// failed: each project was internally consistent, and no check compares a
// label against what the number it sits on actually measures.
//
// So the two measures are kept apart by name. A locale may use a usable-area
// word for a usable-area field, and must not use one for a built-area field.
{
  const USABLE = {
    de: ['wohnfläche'], sv: ['boarea', 'boyta'], no: ['bruksareal'],
    pl: ['powierzchnia użytkowa'], nl: ['woonoppervlak'], fr: ['surface habitable'],
    es: ['superficie útil'], ru: ['полезная площадь'], ar: ['مساحة صافية']
  };
  const isBuiltLabel = (english) => /^(built|built area|built size|total built)$/i.test(english.trim());
  const walk = function* (node, trail = []) {
    if (Array.isArray(node)) { for (const [i, v] of node.entries()) yield* walk(v, [...trail, i]); }
    else if (node && typeof node === 'object') { for (const [k, v] of Object.entries(node)) yield* walk(v, [...trail, k]); }
    else yield [trail, node];
  };
  const at = (node, trail) => trail.reduce((n, k) => (n == null ? n : n[k]), node);
  const offenders = [];
  const projectsDir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(projectsDir)) {
    for (const slug of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, slug, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const [locale, overlay] of Object.entries(project.i18n || {})) {
        const usable = USABLE[locale];
        if (!usable) continue;
        for (const [trail, value] of walk(overlay)) {
          if (typeof value !== 'string') continue;
          const english = at(project, trail);
          if (typeof english !== 'string' || !isBuiltLabel(english)) continue;
          areaMeasureChecked += 1;
          if (usable.some((word) => value.toLowerCase().includes(word))) {
            offenders.push(`${slug} ${locale}: "${value}" for "${english}"`);
          }
        }
      }
    }
  }
  if (offenders.length) {
    fail('content/liora-projects',
      `${offenders.length} built-area label(s) are named with that language's word for usable `
      + `area, so the home reads larger than the figure beside it: `
      + `${offenders.slice(0, 3).join('; ')}`
      + `${offenders.length > 3 ? `, …and ${offenders.length - 3} more` : ''}.`);
  }
}

let profileFactsChecked = 0;

// The facts the website and the Google Business Profile corroborate each
// other on.
//
// The brand query is contested -- a firm one letter away owns it, and a firm
// on the same street owns the local pack -- so the entity is told apart from
// those by the facts both the profile and the schema assert: the same place,
// the same phone, the same coordinates, the same share link, the same hours.
// Each one dropped is a point of agreement given away, and dropping one
// breaks nothing visible, so nothing would have reported it.
//
// Hours came last and are the reason for this check: the schema asserted
// where the business is and said nothing about when it is open, while the
// profile said both.
{
  const distRoot = path.join(root, 'dist');
  const REQUIRED = ['name', 'address', 'telephone', 'email', 'geo', 'hasMap',
    'sameAs', 'openingHoursSpecification', 'description', 'slogan', 'url'];
  const thin = [];
  if (fs.existsSync(distRoot)) {
    for (const file of everyHtmlFile(distRoot)) {
      const html = fs.readFileSync(file, 'utf8');
      if (/name="robots"\s+content="[^"]*noindex/.test(html)) continue;
      for (const [, raw] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
        let parsed;
        try { parsed = JSON.parse(raw); } catch { continue; }
        const nodes = Array.isArray(parsed) ? parsed : (parsed['@graph'] || [parsed]);
        for (const node of nodes) {
          if (!node || node['@type'] !== 'RealEstateAgent') continue;
          profileFactsChecked += 1;
          const absent = REQUIRED.filter((key) => {
            const value = node[key];
            return value === undefined || value === null || value === ''
              || (Array.isArray(value) && !value.length);
          });
          // The profile's own share link is what ties this node to that place
          // rather than to a business with a similar name nearby.
          if (Array.isArray(node.sameAs) && !node.sameAs.some((u) => u.includes('maps.app.goo.gl'))) {
            absent.push('sameAs(profile link)');
          }
          if (absent.length) thin.push(`${path.relative(distRoot, file)} (${absent.join(', ')})`);
        }
      }
    }
  }
  if (thin.length) {
    fail('scripts/lib/brand.mjs',
      `${thin.length} organisation node(s) no longer assert everything the Google Business `
      + `Profile does, so the site and the profile corroborate each other on less: `
      + `${thin.slice(0, 3).join('; ')}`
      + `${thin.length > 3 ? `, …and ${thin.length - 3} more` : ''}.`);
  }
}

let entityIdChecked = 0;

// One entity, one declaration, one description of itself.
//
// Sixty-two pages declared nuevaliving.com/#organization twice. On the
// homepage the two copies disagreed about the entity's @type -- RealEstateAgent
// against Organization -- and about its url, one with a trailing slash and one
// without. A third, hand-written copy sat inside pages/developments.html and
// was the one that disagreed with both. For a site whose problem is that a
// differently-spelled competitor owns its own brand query, publishing three
// versions of your own identity is the last thing you want to be doing.
{
  const distRoot = path.join(root, 'dist');
  const declared = new Map();
  const duplicates = [];
  const missing = [];
  for (const file of fs.existsSync(distRoot) ? everyHtmlFile(distRoot) : []) {
    const html = fs.readFileSync(file, 'utf8');
    if (/<meta name="robots" content="[^"]*noindex/i.test(html)) continue;
    entityIdChecked += 1;
    const rel = path.relative(distRoot, file);
    let count = 0;
    for (const block of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let parsed;
      try { parsed = JSON.parse(block[1]); } catch { continue; }
      for (const node of (Array.isArray(parsed) ? parsed : (parsed['@graph'] || [parsed]))) {
        if (!node || typeof node !== 'object') continue;
        if (!String(node['@id'] || '').endsWith('#organization')) continue;
        // A node carrying only @id is a reference, not a declaration.
        if (!Object.keys(node).some((k) => k !== '@id' && k !== '@context')) continue;
        count += 1;
        for (const key of ['@type', 'url', 'name', 'legalName', 'taxID']) {
          const seen = declared.get(key);
          if (seen === undefined) declared.set(key, node[key]);
          else if (seen !== node[key] && !duplicates.some((d) => d.startsWith(`${key}:`))) {
            duplicates.push(`${key}: "${seen}" on one page, "${node[key]}" on ${rel}`);
          }
        }
      }
    }
    if (count === 0) missing.push(rel);
    else if (count > 1) duplicates.push(`${rel} declares it ${count} times`);
  }
  if (missing.length) {
    fail('dist', `${missing.length} indexable page(s) declare no organisation entity: `
      + `${missing.slice(0, 4).join(', ')}`
      + `${missing.length > 4 ? `, …and ${missing.length - 4} more` : ''}.`);
  }
  if (duplicates.length) {
    fail('dist', `the organisation entity is not described consistently across the site: `
      + `${duplicates.slice(0, 3).join('; ')}.`);
  }
}

let segmentLinkChecked = 0;

// Internal linking between area guides and segment pages runs both ways.
//
// The segment pages linked to all six area pages; the area pages linked back
// to at most one of them, and three linked to none. That left the site's most
// commercial destinations -- "new-build apartments in X" -- unreachable from
// the area guide that ranks for the same place.
//
// The mapping lives in nueva-areas.json, so this checks it against what is
// actually built: every listed target has to exist, and every segment page
// has to be reachable from at least one area page.
{
  const distRoot = path.join(root, 'dist');
  const areasSource = path.join(root, 'content', 'nueva-areas.json');
  if (fs.existsSync(distRoot) && fs.existsSync(areasSource)) {
    const areas = JSON.parse(fs.readFileSync(areasSource, 'utf8'));
    const linked = new Set();
    const dangling = [];
    for (const area of areas) {
      for (const [, output] of area.relatedSegments || []) {
        segmentLinkChecked += 1;
        linked.add(output);
        if (!fs.existsSync(path.join(distRoot, output))) {
          dangling.push(`${area.slug} -> ${output}`);
        }
      }
    }
    const orphans = fs.readdirSync(distRoot)
      .filter((f) => f.startsWith('new-build-') && f.endsWith('.html') && !linked.has(f));
    if (dangling.length) {
      fail('content/nueva-areas.json',
        `${dangling.length} area page(s) link to a segment page that is not built: ${dangling.join(', ')}.`);
    }
    if (orphans.length) {
      fail('content/nueva-areas.json',
        `${orphans.length} segment page(s) are not linked from any area guide, so the linking runs `
        + `one way only: ${orphans.join(', ')}.`);
    }
  }
}

let faqSchemaChecked = 0;

// A visible FAQ must be marked up as one, in the reader's language.
//
// The general questions lived in strings.json for the visible accordion and in
// a second hardcoded English copy in build_dist.mjs for the schema. Only the
// English root pages got the copy, so all six guides shipped with no FAQ
// markup in any language and advisory, index and referrals had none in their
// nine locale versions -- 88 pages with a visible FAQ that no search engine
// could read as one.
//
// The first attempt at fixing it built the schema before the translation pass,
// which is a literal find/replace over the whole document including JSON-LD.
// The table translates the string "FAQ", so the type token itself came out as
// "@type": "Vanliga frågorPage" in eight of nine languages -- valid JSON,
// meaningless to a parser. So this checks three things at once: the schema
// exists, its @type survived, and its first question is the first question the
// page actually shows.
{
  const distRoot = path.join(root, 'dist');
  const missing = [];
  const mismatched = [];
  for (const file of fs.existsSync(distRoot) ? everyHtmlFile(distRoot) : []) {
    const html = fs.readFileSync(file, 'utf8');
    const visible = html.match(
      /<details class="segment-faq-item"[^>]*>\s*<summary>([\s\S]*?)<\/summary>/);
    if (!visible) continue;
    faqSchemaChecked += 1;
    const rel = path.relative(distRoot, file);
    const strip = (fragment) => fragment.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    let faq = null;
    for (const block of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let parsed;
      try { parsed = JSON.parse(block[1]); } catch { continue; }
      for (const node of (Array.isArray(parsed) ? parsed : (parsed['@graph'] || [parsed]))) {
        if (node && node['@type'] === 'FAQPage') faq = node;
      }
    }
    if (!faq) { missing.push(rel); continue; }
    const first = faq.mainEntity?.[0]?.name;
    if (strip(first || '') !== strip(visible[1])) {
      mismatched.push(`${rel} (schema "${String(first).slice(0, 30)}" vs page "${strip(visible[1]).slice(0, 30)}")`);
    }
  }
  if (missing.length) {
    fail('dist', `${missing.length} page(s) render a FAQ but ship no FAQPage schema: `
      + `${missing.slice(0, 4).join(', ')}`
      + `${missing.length > 4 ? `, …and ${missing.length - 4} more` : ''}.`);
  }
  if (mismatched.length) {
    fail('dist', `${mismatched.length} page(s) carry FAQ schema that does not match the FAQ shown: `
      + `${mismatched.slice(0, 3).join('; ')}.`);
  }
}

let registerPagesChecked = 0;

// One form of address per language, across every page type.
//
// The site said "ni" on its advisory and about pages and "du" in its guides,
// so a Swedish visitor was addressed differently depending on where they
// landed -- and the shared CTA band ended up with a heading in one register
// above a button in the other. The copy lives in six different places
// (translation tables, strings.json, per-project i18n overlays, the areas
// file, the homepage builder and the segment tables), which is why no single
// pass ever caught it.
//
// Norwegian is deliberately absent: "De" is archaic there, so "du" IS the
// correct formal address and converting it would be an error.
{
  const distRoot = path.join(root, 'dist');
  // JavaScript's \b is ASCII-only, so /\btes\b/ matches inside "êtes" and
  // /\bdu\b/ inside "födu". Every one of these languages has accented letters,
  // so the boundaries have to be Unicode letter lookarounds instead.
  const word = (alternatives, flags = 'gu') =>
    new RegExp(`(?<!\\p{L})(?:${alternatives})(?!\\p{L})`, flags);
  const INFORMAL = {
    sv: word('du|dig|din|ditt|dina', 'giu'),
    de: word('du|dich|dir|dein|deine|deinen|deinem|deiner', 'giu'),
    nl: word('jij|jou|jouw|jullie', 'giu'),
    fr: word('tu|ton|tes|toi', 'gu'),
    // Polish: second-person singular verb endings and the polite dative Ci,
    // but not the imperatives Polish UI conventionally uses on buttons
    // (Zapisz, Napisz, Wyślij), which are not read as addressing anyone.
    pl: word('\\w*(?:esz|asz|isz|ysz|łeś|łaś)|Ci|Ciebie|Cię|Tobie|Twój|Twoja|Twoje|Twoim|Twoich|Twojej|Twoją', 'gu'),
    // Spanish: infinitives carrying an enclitic -te (ayudarte, ponerte). The
    // allowlist below covers the nouns that merely end in -te and the ones
    // that are not clitics at all. The tu possessives, pronouns, verb endings
    // and imperatives live in spanishTuFindings(), which also reads the
    // overlays and the whole page instead of <main> alone.
    es: word('\\w+(?:ar|er|ir)te', 'giu'),
  };
  const ALLOWED = {
    pl: /^(nasz|Nasz|wasz|Wasz|Zapisz|zapisz|Napisz|napisz|Podpisz|podpisz|Opisz|opisz|Wpisz|wpisz)$/,
    es: /^(comparte|comparten|parte|aparte|convierte|advierte|advierten|fuerte|reparte|arte|corte|norte|deporte|soporte|reporte|suerte|muerte|puente|frente)$/i,
  };
  const offenders = [];
  for (const [locale, pattern] of Object.entries(INFORMAL)) {
    const dir = path.join(distRoot, locale);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.html'))) {
      const html = fs.readFileSync(path.join(dir, file), 'utf8');
      const main = html.match(/<main[\s\S]*?<\/main>/);
      if (!main) continue;
      registerPagesChecked += 1;
      // Unit references ("DU-04", "TU-2B") are codes, not the pronoun.
      const text = main[0].replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')
        .replace(/(?<!\p{L})\p{Lu}{1,4}-\d[\w-]*/gu, ' ');
      const allowed = ALLOWED[locale];
      const found = (text.match(pattern) || []).filter((w) => !allowed || !allowed.test(w));
      if (found.length) offenders.push(`${locale}/${file} ("${found[0]}", ${found.length}x)`);
    }
  }
  if (offenders.length) {
    fail('dist', `${offenders.length} page(s) address the reader informally in a language the site `
      + `addresses formally: ${offenders.slice(0, 4).join(', ')}`
      + `${offenders.length > 4 ? `, …and ${offenders.length - 4} more` : ''}.`);
  }
}

// Spanish pages as the visitor reads them: usted, never tu.
//
// The register check above stops at <main> and, for Spanish, only knew the tu
// possessives and clitics. This reads the whole body (header, footer, forms,
// lightboxes) plus the attribute text a visitor sees -- placeholders, labels,
// titles, alt text, the page title and the meta descriptions -- for every
// tu form spanishTuFindings() recognises, so copy that comes from the
// homepage builder or a runtime string table is held to the same standard as
// the translation tables.
{
  const dir = path.join(dist, 'es');
  const offenders = [];
  if (fs.existsSync(dir)) {
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.html')).sort()) {
      const html = fs.readFileSync(path.join(dir, file), 'utf8');
      const body = html.match(/<body[\s\S]*<\/body>/)?.[0] ?? html;
      const attributes = [...body.matchAll(/\s(?:placeholder|aria-label|title|alt|data-[a-z-]*(?:message|error|label|text|placeholder)[a-z-]*)="([^"]*)"/g)]
        .map((m) => m[1]);
      const head = [...html.matchAll(/<title>([\s\S]*?)<\/title>/g)].map((m) => m[1]);
      for (const m of html.matchAll(/<meta\s[^>]*?(?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)"[^>]*?content="([^"]*)"/g)) {
        head.push(m[1]);
      }
      spanishRegisterChecked += 1;
      const found = spanishTuFindings([body, ...attributes, ...head].join('\n'));
      if (found.length) offenders.push(`es/${file} (${found[0].why}: "${found[0].text}", ${found.length}x)`);
    }
  }
  if (offenders.length) {
    fail('dist', `${offenders.length} Spanish page(s) address the reader as tu, where the site says usted: `
      + `${offenders.slice(0, 4).join(', ')}${offenders.length > 4 ? `, ...and ${offenders.length - 4} more` : ''}.`);
  }
}

let sharedFragmentsChecked = 0;

// Text with no translation entry at all is invisible to the unreplaced-source
// check, because that check can only look for strings the table knows about.
//
// The guides shipped nine such gaps: compare-table cells ("Covered", "Resale"),
// card headings ("Broker", "Refuse", "Valuation") and a hero kicker reading
// "How to Buy a New-Build on the Costa del Sol · 7 Steps for 2026" in all nine
// languages. Each was short enough to read as a design element rather than as
// copy, which is how they survived several translation passes.
//
// So compare the built pages instead of the table: any text node that is
// byte-identical in English and in every one of the nine locales is either a
// proper noun, a number, or a string nobody translated.
{
  const distRoot = path.join(root, 'dist');
  // Proper nouns are supposed to be identical in every language, so they are
  // read out of the source data rather than listed here -- a new project or
  // area then needs no edit to this check, and cannot be quietly exempted by
  // someone widening a hardcoded pattern.
  const properNouns = new Set();
  const areasFile = path.join(root, 'content', 'nueva-areas.json');
  if (fs.existsSync(areasFile)) {
    for (const area of JSON.parse(fs.readFileSync(areasFile, 'utf8'))) {
      properNouns.add(area.name);
      for (const price of area.prices || []) properNouns.add(price.label);
      for (const item of area.spotlight?.items || []) properNouns.add(item[0]);
    }
  }
  const projectsDir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(projectsDir)) {
    for (const dir of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, dir, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      properNouns.add(project.name);
      properNouns.add(project.shortName);
      // The location shown on a project card ("Rio Real", "Golf Valley") is a
      // place name too, and appears on the area pages that list the project.
      properNouns.add(project.card?.label);
      properNouns.add(project.hero?.location);
    }
  }
  const KEEP = /^(IVA|AJD|ITP|NIE|LOE|Nueva Living|Costa del Sol|Sasan Raftari|aval|seguro|tasaci|basura)/;
  // Numbers, measurements, price bands and bare HTML entities carry no language.
  const NUMERIC = /^(?:[\d\s%€.,·\/–—&;a-z-]+|&#\d+;|[\d\s,.]+[–-][\d\s,.]+\s*m²|[\d\s,.]+\s*m²|&euro;[\d,]+\+?|Phase \d+|€[\d,.\s]+\s*\/\s*m²)$/;
  const textNodes = (file) => {
    const html = fs.readFileSync(file, 'utf8');
    const main = html.match(/<main[\s\S]*?<\/main>/);
    if (!main) return null;
    return new Set(main[0].replace(/<script[\s\S]*?<\/script>/g, ' ')
      .split(/<[^>]+>/).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean));
  };
  const untranslated = [];
  for (const file of fs.existsSync(distRoot) ? fs.readdirSync(distRoot) : []) {
    // Guides and area pages: both are long-form, both are hand-authored in
    // English first, and both are where untranslated copy hides longest.
    if (!/^(guide|area)-/.test(file) || !file.endsWith('.html')) continue;
    const english = textNodes(path.join(distRoot, file));
    if (!english) continue;
    let shared = english;
    for (const locale of ENTRY_LOCALES) {
      const localePage = path.join(distRoot, locale, file);
      if (!fs.existsSync(localePage)) continue;
      const here = textNodes(localePage);
      if (!here) continue;
      shared = new Set([...shared].filter((t) => here.has(t)));
    }
    sharedFragmentsChecked += 1;
    for (const text of shared) {
      if (text.length <= 3 || NUMERIC.test(text) || KEEP.test(text)) continue;
      if (properNouns.has(text) || properNouns.has(text.replace(/&amp;/g, '&'))) continue;
      untranslated.push(`${file}: "${text.slice(0, 44)}"`);
    }
  }
  if (untranslated.length) {
    fail('dist', `${untranslated.length} text fragment(s) are identical in English and in all nine `
      + `locales, so they were never translated: ${untranslated.slice(0, 5).join('; ')}`
      + `${untranslated.length > 5 ? `, …and ${untranslated.length - 5} more` : ''}.`);
  }
}

let titleCaseChecked = 0;

// Sentence case in every language but German.
//
// Twenty-three translations copied the English Title Case straight across --
// "Stel een Echte Shortlist Samen", "Compara Opciones Reales". Dutch, Spanish
// and French capitalise a heading's first word and its proper nouns, nothing
// else, so this read as machine output in exactly the languages the site is
// trying to sound native in. German is exempt: it capitalises every noun.
{
  const PROPER = /^(Nueva|Living|Costa|del|Sol|Marbell[a-zę]*|Estepon\S*|Elvir\S*|Cancelada|New|Golden|Mile|Signature|Iconic|Sky|Villa|Park|West|East|Oost|Oeste|Ouest|Est|Vest|V[aä]st|Wschód|Zachód|Benah[aá]v[ií]s|M[aá]laga|Andaluc[ií]a|Andalousie|Mijas|Fuengirol[aęy]*|Ban[uú]s|Puerto|Golf|Valley|Sotogrande|Casares|Benalm[aá]den[aeę]*|Torremolinos|San|Pedro|Alc[aá]ntara|Guadalmina|Guadaiza|Espa[nñ]a|Espagne|Spanje|Pa[ií]ses|Bajos|Pays-Bas|Nederl\S*|Holand\S*|[ÁA]msterdam\S*|Suecia|Su[eè]de|Zweden|Szwecj\S*|Sverige|Stockholm|Sztokholm\S*|Estocolmo|Noruega|Norv[eè]ge|Noorwegen|Norwegi\S*|Norge|Oslo|Spani\w*|Hiszpani\w*|Andaluz\w*|Andalusi\w*|Andalousie|Sasan[a]?|Raftari(ego)?|IVA|AJD|ITP|NIE|LOE|Ley|ChatGPT|Claude)$/;
  const CASED = ['es', 'fr', 'nl', 'pl', 'sv', 'no'];
  const offenders = [];
  // Only entries whose English source is itself Title Case -- a heading or a
  // button label. Those are the ones a translator copies the casing from. In a
  // full English sentence a mid-string capital is a proper noun, not a style.
  const isTitleCase = (text) => {
    if (/[.?!:;,]/.test(text) || text.includes('<')) return false;
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length < 2) return false;
    const significant = words.filter((w) => w.length > 3);
    return significant.length >= 2 && significant.every((w) => /^[A-Z]/.test(w));
  };
  // Place names are Title Case in every language -- "Marbella Este", "La Milla
  // de Oro", "Złoty Trójkąt". They are read out of the area data rather than
  // pattern-matched, so a new sub-area is exempt because it IS a place, not
  // because someone loosened the check.
  const placeNames = new Set();
  const areasSource = path.join(root, 'content', 'nueva-areas.json');
  if (fs.existsSync(areasSource)) {
    for (const area of JSON.parse(fs.readFileSync(areasSource, 'utf8'))) {
      placeNames.add(area.name);
      for (const item of area.subareas?.items || []) placeNames.add(item[0]);
      for (const item of area.spotlight?.items || []) placeNames.add(item[0]);
      for (const price of area.prices || []) placeNames.add(price.label);
    }
  }
  for (const entry of allEntries) {
    if (placeNames.has(entry.find)) { titleCaseChecked += 1; continue; }
    if (!isTitleCase(entry.find)) { titleCaseChecked += 1; continue; }
    for (const locale of CASED) {
      const value = entry[locale];
      if (typeof value !== 'string' || value.includes('<') || value.includes('&')) continue;
      // Each sentence capitalises its own first word, so check sentences, not
      // the whole string -- otherwise "¿Lo sabías? Financiación" reads as a
      // violation when it is simply a second sentence.
      for (const sentence of value.split(/[.?!:¿¡]+/)) {
        // A numbered label -- "03 — Trädgårdsgård", as the retired viewer's
        // scene labels were -- does not start its sentence with the ordinal,
        // so without dropping it every such label reads as a violation of its
        // own first letter. 144 of them did.
        const words = sentence.replace(/^\s*\d+\s*[—–-]\s*/, '').split(/\s+/).filter(Boolean);
        if (words.length < 2) continue;
        const tail = words.slice(1).filter((w) => !PROPER.test(w.replace(/[.,:;?!/'’]/g, '')));
        if (!tail.length) continue;
        const capped = tail.filter((w) => /^[A-ZÁÉÍÓÚÑÅÄÖŁŚŻŹĆĘĄ][a-záéíóúñåäöłśżźćęą]{2,}$/.test(w));
        if (capped.length) {
          offenders.push(`${locale}: "${sentence.trim().slice(0, 44)}"`);
          break;
        }
      }
    }
    titleCaseChecked += 1;
  }
  if (offenders.length) {
    fail('scripts/lib/footer_page_translations.mjs',
      `${offenders.length} translation(s) carry English Title Case into a language that uses `
      + `sentence case: ${offenders.slice(0, 5).join('; ')}`
      + `${offenders.length > 5 ? `, …and ${offenders.length - 5} more` : ''}.`);
  }
}

let translationConflictsChecked = 0;

// One English string, one translation per language.
//
// Fourteen find strings were authored twice with different translations --
// "Start Your Search" three times. Which one the site rendered was decided by
// the order the group files happen to be concatenated in, not by the page. It
// showed: the shared guide CTA read "Låt oss hitta det som passar dig" above a
// button saying "Starta er sökning", two different registers of Swedish "you"
// inside one band, because the heading and the button matched entries from
// different files. Nothing failed, because each entry was internally complete.
{
  const byFind = new Map();
  for (const entry of allEntries) {
    if (!byFind.has(entry.find)) byFind.set(entry.find, []);
    byFind.get(entry.find).push(entry);
  }
  const conflicts = [];
  let conflictFile = 'scripts/lib/footer_page_translations.mjs';
  for (const [find, list] of byFind) {
    translationConflictsChecked += 1;
    if (list.length < 2) continue;
    const differing = ENTRY_LOCALES.filter((l) => new Set(list.map((e) => e[l])).size > 1);
    if (differing.length) {
      conflictFile = list[0].source || conflictFile;
      conflicts.push(`"${find.slice(0, 48)}" (${differing.join(', ')})`);
    }
  }
  if (conflicts.length) {
    fail(conflictFile,
      `${conflicts.length} English string(s) carry more than one translation, so which one renders `
      + `depends on file order rather than on the page: ${conflicts.slice(0, 4).join('; ')}`
      + `${conflicts.length > 4 ? `, …and ${conflicts.length - 4} more` : ''}.`);
  }
}

let revealPagesChecked = 0;

// A page that hides content on scroll must ship the code that unhides it.
//
// The guides styled .g-reveal to opacity 0 by default, but the observer that
// adds .in lived inside two guides' own body copy instead of the shared
// template. The other four shipped a hero followed by 1,200 words of invisible
// text still holding its full height -- in all ten languages. Nothing failed,
// because the CSS and the script were authored in different files and neither
// knew the other was required. So: every built page carrying .g-reveal must
// carry exactly one reveal script, and the CSS must gate hiding on the class
// that script sets, so hiding can never outlive the unhiding.
{
  const distRoot = path.join(root, 'dist');
  const cssFile = path.join(root, 'assets', 'liora', 'liora-pages.css');
  if (fs.existsSync(distRoot) && fs.existsSync(cssFile)) {
    const css = fs.readFileSync(cssFile, 'utf8');
    const hidingRules = css.match(/^[^{}\n]*\.g-reveal(?![-\w])[^{}]*\{[^}]*opacity:\s*0[^}]*\}/gm) || [];
    const ungated = hidingRules.filter((rule) => !rule.split('{')[0].includes('.reveal-ready'));
    if (ungated.length) {
      fail('assets/liora/liora-pages.css',
        `${ungated.length} rule(s) hide .g-reveal without gating on .reveal-ready, so the content `
        + 'stays invisible on any page whose reveal script is missing or throws.');
    }
    const missingScript = [];
    const duplicateScript = [];
    for (const file of everyHtmlFile(distRoot)) {
      const html = fs.readFileSync(file, 'utf8');
      if (!html.includes('g-reveal')) continue;
      revealPagesChecked += 1;
      const observers = (html.match(/querySelectorAll\('\.g-reveal'\)/g) || []).length;
      const rel = path.relative(distRoot, file);
      if (observers === 0) missingScript.push(rel);
      else if (observers > 1) duplicateScript.push(rel);
    }
    if (missingScript.length) {
      fail('dist', `${missingScript.length} page(s) hide content behind .g-reveal but ship no reveal `
        + `script, so the body never becomes visible: ${missingScript.slice(0, 4).join(', ')}`
        + `${missingScript.length > 4 ? `, …and ${missingScript.length - 4} more` : ''}.`);
    }
    // Same failure, different element: the closing disclaimer and CTA band were
    // pasted into two guides' body copy, so four guides ended on the last FAQ
    // answer with no advice notice and no way to contact anyone.
    const badTail = [];
    for (const file of everyHtmlFile(distRoot)) {
      const html = fs.readFileSync(file, 'utf8');
      if (!html.includes('guide-article-page')) continue;
      const ctas = (html.match(/class="cta-band"/g) || []).length;
      const discs = (html.match(/class="guide-disclaimer/g) || []).length;
      if (ctas !== 1 || discs !== 1) {
        badTail.push(`${path.relative(distRoot, file)} (${ctas} CTA, ${discs} disclaimer)`);
      }
    }
    if (badTail.length) {
      fail('dist', `${badTail.length} guide page(s) do not end with exactly one disclaimer and one `
        + `CTA band: ${badTail.slice(0, 4).join(', ')}`
        + `${badTail.length > 4 ? `, …and ${badTail.length - 4} more` : ''}.`);
    }
    if (duplicateScript.length) {
      fail('dist', `${duplicateScript.length} page(s) ship the reveal script more than once, which `
        + `means it is pasted into page bodies instead of the shared template: `
        + `${duplicateScript.slice(0, 4).join(', ')}.`);
    }
  }
}

let ogLocalesChecked = 0;

// Every page carries og:locale, and the English one says en_GB.
//
// The earlier guard checked the shape of the value but not its presence, so
// compare.html, thank-you.html and 404.html shipped without one in all nine
// locales: build_dist stamps it on the English pages and runs after the pass
// that clones them, so there was nothing for the clone to copy. English said
// en_US while every word of the copy is British -- "Coloured", "neighbouring",
// "organised", "metre", and not one American spelling anywhere.
{
  const missing = [];
  let wrongEnglish = 0;
  const walk = (dir, locale) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'assets') walk(full, /^[a-z]{2}$/.test(entry.name) ? entry.name : locale);
      } else if (entry.name.endsWith('.html')) {
        const value = /<meta property="og:locale" content="([^"]*)"/
          .exec(fs.readFileSync(full, 'utf8'))?.[1];
        if (!value) missing.push(path.relative(dist, full));
        else if (!locale && value !== 'en_GB') wrongEnglish += 1;
      }
    }
  };
  if (fs.existsSync(dist)) walk(dist, null);
  if (missing.length) {
    fail('dist', `${missing.length} page(s) have no og:locale: ${missing.slice(0, 4).join(', ')}.`);
  }
  if (wrongEnglish) {
    fail('dist', `${wrongEnglish} English page(s) declare an og:locale other than en_GB, `
      + `which is the variety the copy is written in.`);
  }
}

// og:locale is language_TERRITORY, not a bare language code.
//
// English shipped "en_US" and every other language shipped its bare code --
// "de", "es", "ar". Open Graph defines the value as language_TERRITORY, so
// the nine locale versions were malformed and simply ignored by the networks
// that read it. It looked right in a diff, which is why it survived: the
// value matched the page's own lang attribute, and lang is where a bare code
// is correct.
{
  const distRoot = path.join(root, 'dist');
  if (fs.existsSync(distRoot)) {
    const malformed = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== 'assets') walk(full);
        } else if (entry.name.endsWith('.html')) {
          const value = /<meta property="og:locale" content="([^"]*)"/
            .exec(fs.readFileSync(full, 'utf8'))?.[1];
          if (!value) continue;
          ogLocalesChecked += 1;
          if (!/^[a-z]{2}_[A-Z]{2}$/.test(value)) {
            malformed.push(`${path.relative(distRoot, full)} ("${value}")`);
          }
        }
      }
    };
    walk(distRoot);
    if (malformed.length) {
      fail('dist', `${malformed.length} page(s) carry a malformed og:locale: `
        + `${malformed.slice(0, 4).join(', ')}`
        + `${malformed.length > 4 ? `, …and ${malformed.length - 4} more` : ''}. `
        + 'Open Graph wants language_TERRITORY (de_DE), not the bare language code.');
    }
  }
}

let descriptionRatiosChecked = 0;

// A translated description must carry the same substance as the English.
//
// About, advisory and contact each had a full English description --
// "Meet Sasan Raftari... 40+ developers", "usually within one
// working day", "contracts, payment schedules and bank guarantees" -- and a
// generic one-liner in all nine languages, roughly half the length, with
// every specific dropped. Nothing was untranslated, so no check for English
// could see it. The English text had been improved in build_dist's pageMeta
// and the builders' own copy, which is what the locale pages use, never
// followed.
//
// Length is a proxy, and a crude one: a language can be terser than English
// and still say everything. Two thirds is loose enough to allow that and
// tight enough to catch a sentence that has been replaced by a label.
const MIN_DESCRIPTION_RATIO = 0.7;

{
  const distRoot = path.join(root, 'dist');
  const readDescription = (file) => {
    if (!fs.existsSync(file)) return null;
    const html = fs.readFileSync(file, 'utf8');
    if (/name="robots"\s+content="[^"]*noindex/.test(html)) return null;
    return /<meta name="description" content="([^"]*)"/.exec(html)?.[1] || null;
  };
  if (fs.existsSync(distRoot)) {
    const thin = [];
    for (const entry of fs.readdirSync(distRoot).filter((f) => f.endsWith('.html'))) {
      const english = readDescription(path.join(distRoot, entry));
      if (!english) continue;
      for (const locale of ENTRY_LOCALES) {
        const translated = readDescription(path.join(distRoot, locale, entry));
        if (!translated) continue;
        descriptionRatiosChecked += 1;
        const ratio = translated.length / english.length;
        if (ratio < MIN_DESCRIPTION_RATIO) {
          thin.push(`  ${locale}/${entry}: ${translated.length} chars against ${english.length} (${ratio.toFixed(2)})`);
        }
      }
    }
    if (thin.length) {
      fail('dist', `${thin.length} translated description(s) are far shorter than the English:\n`
        + `${thin.slice(0, 5).join('\n')}\n`
        + 'Check the translation still carries the specifics -- the names, the '
        + 'numbers, the promise -- rather than having been reduced to a label.');
    }
  }
}

let uniqueMetaChecked = 0;

// Within one language, no two pages share a title or a description.
//
// Fifteen of the thirty projects carried their seoDescription in English on
// all nine locales -- 135 meta descriptions, the text that actually appears
// in a result, identical across languages and untranslated. Nothing caught
// it, because the sweep for surviving English only ever read visible text.
//
// Per language, not across languages: Swedish and Norwegian both write "Om
// oss", Dutch and German both write "Villa in Estepona". Those are different
// URLs with different lang attributes and reciprocal hreflang, and rewriting
// one of them to satisfy a counter would be worse copy for no gain.
{
  const distRoot = path.join(root, 'dist');
  if (fs.existsSync(distRoot)) {
    const byLocale = new Map();
    const walk = (dir, locale) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === 'assets') continue;
          walk(full, ENTRY_LOCALES.includes(entry.name) ? entry.name : locale);
        } else if (entry.name.endsWith('.html')) {
          const html = fs.readFileSync(full, 'utf8');
          if (/name="robots"\s+content="[^"]*noindex/.test(html)) continue;
          if (!byLocale.has(locale)) byLocale.set(locale, { title: new Map(), desc: new Map() });
          const bucket = byLocale.get(locale);
          const rel = path.relative(distRoot, full).split(path.sep).join('/');
          for (const [field, pattern] of [['title', /<title>([^<]*)<\/title>/],
                                          ['desc', /<meta name="description" content="([^"]*)"/]]) {
            const value = pattern.exec(html)?.[1]?.trim();
            if (!value) continue;
            uniqueMetaChecked += 1;
            if (!bucket[field].has(value)) bucket[field].set(value, []);
            bucket[field].get(value).push(rel);
          }
        }
      }
    };
    walk(distRoot, 'en');
    const clashes = [];
    for (const [locale, bucket] of byLocale) {
      for (const field of ['title', 'desc']) {
        for (const [value, files] of bucket[field]) {
          if (files.length > 1) {
            clashes.push(`  [${locale}] ${field}: ${files.slice(0, 3).join(', ')} share "${value.slice(0, 45)}…"`);
          }
        }
      }
    }
    if (clashes.length) {
      fail('dist', `${clashes.length} page(s) in one language share a title or description:\n`
        + `${clashes.slice(0, 5).join('\n')}`);
    }
  }
}

let sitemapPagesChecked = 0;

// The sitemap lists every indexable page, and only those.
//
// This was checked by hand and the hand got it wrong: comparing the
// sitemap's URL count against the audit's page count suggested a hundred
// pages were going unsubmitted, when the two numbers were simply counting
// different things -- the audit walks the repo root and the locale
// directories, the sitemap describes dist. The real answer was an exact
// match. A count that has to be interpreted is a count worth automating.
{
  const distRoot = path.join(root, 'dist');
  const sitemapPath = path.join(distRoot, 'sitemap.xml');
  if (fs.existsSync(sitemapPath)) {
    const listed = new Set([...fs.readFileSync(sitemapPath, 'utf8')
      .matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]));
    const indexable = new Map();
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== 'assets') walk(full);
        } else if (entry.name.endsWith('.html')) {
          const html = fs.readFileSync(full, 'utf8');
          if (/name="robots"\s+content="[^"]*noindex/.test(html)) continue;
          const rel = path.relative(distRoot, full).split(path.sep).join('/');
          const url = rel.endsWith('index.html')
            ? `https://nuevaliving.com/${rel.slice(0, -'index.html'.length)}`
            : `https://nuevaliving.com/${rel}`;
          indexable.set(url, rel);
        }
      }
    };
    walk(distRoot);
    sitemapPagesChecked = indexable.size;
    const unsubmitted = [...indexable.keys()].filter((url) => !listed.has(url));
    const orphaned = [...listed].filter((url) => !indexable.has(url));
    if (unsubmitted.length) {
      fail('dist/sitemap.xml', `${unsubmitted.length} indexable page(s) are not in the sitemap: `
        + `${unsubmitted.slice(0, 4).map((u) => indexable.get(u)).join(', ')}`
        + `${unsubmitted.length > 4 ? `, …and ${unsubmitted.length - 4} more` : ''}.`);
    }
    if (orphaned.length) {
      fail('dist/sitemap.xml', `${orphaned.length} sitemap URL(s) point at a page that is `
        + `noindex or missing: ${orphaned.slice(0, 4).join(', ')}`
        + `${orphaned.length > 4 ? `, …and ${orphaned.length - 4} more` : ''}.`);
    }
  }
}

let redirectRulesChecked = 0;

// A redirect rule that a real file shadows does nothing.
//
// Netlify serves a matching static file in preference to a redirect rule
// unless the rule is forced with a trailing "!". The ten rules folding
// /sv/index.html into /sv/ are exactly that shape, and without the bang they
// would have shipped looking correct and doing nothing. Duplicated from-paths
// are the other silent case: the second rule never runs.
{
  const redirectsPath = path.join(root, 'dist', '_redirects');
  if (fs.existsSync(redirectsPath)) {
    const rules = fs.readFileSync(redirectsPath, 'utf8').split('\n')
      .map((line) => line.trim()).filter(Boolean)
      .map((line) => line.split(/\s+/));
    redirectRulesChecked = rules.length;
    const seen = new Set();
    const duplicated = [];
    const shadowed = [];
    for (const [from, , status] of rules) {
      if (seen.has(from)) duplicated.push(from);
      seen.add(from);
      if (from.endsWith('*') || from === '/') continue;
      const target = path.join(root, 'dist', from.replace(/^\//, ''));
      if (fs.existsSync(target) && fs.statSync(target).isFile() && !String(status).endsWith('!')) {
        shadowed.push(from);
      }
    }
    if (shadowed.length) {
      fail('dist/_redirects', `${shadowed.length} rule(s) are shadowed by a real file and will `
        + `never run: ${shadowed.slice(0, 4).join(', ')}. Netlify serves the file unless the `
        + 'status carries a trailing "!".');
    }
    // Pretty URLs answers the extensionless form from the .html file, so an
    // unforced rule here is consulted only after Netlify has already served
    // the page. Every rule folding one URL form into another has to be forced.
    const unforced = rules
      .filter(([from, to, status]) => status === '301' && to && to.endsWith('.html')
        && from === to.slice(0, -'.html'.length))
      .map(([from]) => from);
    if (unforced.length) {
      fail('dist/_redirects', `${unforced.length} extensionless rule(s) are not forced: `
        + `${unforced.slice(0, 4).join(', ')}. Netlify's Pretty URLs answers these from the `
        + '.html file before an unforced rule runs, so they do nothing.');
    }
    if (duplicated.length) {
      fail('dist/_redirects', `${duplicated.length} duplicated from-path(s): `
        + `${duplicated.slice(0, 4).join(', ')}. Only the first rule for a path ever runs.`);
    }

    // Netlify reads _redirects before netlify.toml, and this file ends in a
    // catch-all 404. Anything routed only from netlify.toml is therefore dead
    // on arrival -- the catch-all answers it first. /unsubscribe shipped that
    // way: the deploy was green, the rule was syntactically fine, and the URL
    // returned 404 in production because it was never reached.
    const tomlPath = path.join(root, 'netlify.toml');
    if (fs.existsSync(tomlPath)) {
      const unreachable = [...fs.readFileSync(tomlPath, 'utf8')
        .matchAll(/\[\[redirects\]\][^[]*?from\s*=\s*"([^"]+)"/g)]
        .map((match) => match[1])
        .filter((from) => !from.endsWith('*') && !seen.has(from));
      if (unreachable.length) {
        fail('netlify.toml', `${unreachable.length} redirect rule(s) are unreachable: `
          + `${unreachable.slice(0, 4).join(', ')}. dist/_redirects is read first and ends in a `
          + 'catch-all 404, so a route declared only here never runs. Emit it from '
          + 'build_dist.mjs instead.');
      }
    }
  }
}

let placeSpellingsChecked = 0;

// Place names have one spelling.
//
// "Puerto Banus" without the accent sat in 235 places against 1098 with it,
// and "Benahavís" was written "Benahávis" -- accent on the wrong vowel -- in
// sixteen, including a whole area guide in four languages. Both are the kind
// of thing that reads as sloppiness to a local buyer and splits a search term
// in two.
//
// The check runs over sources rather than output, because the wrong spelling
// has to be fixed in the English AND in every translation table's find string
// in the same pass: correcting one side alone stops the entries matching and
// silently reverts whole paragraphs to English. That happened twice while
// this was being fixed.
{
  // Only spellings that are unambiguously wrong. "Nueva Andalucia" without the
  // accent is deliberate in a dozen files -- it is a filter key the discovery
  // JS matches on, not display text -- so it is not listed here.
  const WRONG_SPELLINGS = [
    ['Puerto Banus', 'Puerto Banús'],
    ['Benahávis', 'Benahavís']
  ];
  const roots = ['scripts', 'content', 'pages'];
  const files = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(mjs|json|html)$/.test(entry.name)
        && entry.name !== 'audit_site_consistency.mjs') files.push(full);
    }
  };
  for (const root_ of roots) walk(path.join(root, root_));
  for (const [wrong, right] of WRONG_SPELLINGS) {
    placeSpellingsChecked += 1;
    const offenders = [];
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      // No subtraction: "Puerto Banus" is not a substring of "Puerto Banús"
      // -- they differ at the u. Deducting the correct spellings made the
      // count negative and the check silently passed.
      const count = text.split(wrong).length - 1;
      if (count > 0) offenders.push(`${path.relative(root, file)} (${count})`);
    }
    if (offenders.length) {
      fail('place names', `"${wrong}" should be "${right}": ${offenders.slice(0, 4).join(', ')}`
        + `${offenders.length > 4 ? `, …and ${offenders.length - 4} more` : ''}. `
        + 'Fix the English and every translation table\'s find string together -- '
        + 'changing one side stops the entries matching and reverts paragraphs to English.');
    }
  }
}

let breadcrumbTrailsChecked = 0;

// A breadcrumb may not say the same thing twice.
//
// Three segment pages named themselves after their own parent area, so the
// trail read "Elviria > Elviria" -- invisible until both crumbs were finally
// translated, because before that one said "Эльвирия" and the other "Elviria"
// and the repetition looked like two different places. Naming the page type
// instead then collided with the Developments crumb in Russian, where both
// are "Новостройки". Two different mistakes, one shape.
{
  for (const locale of ['', ...ENTRY_LOCALES]) {
    const dir = path.join(root, locale);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.html'))) {
      const html = fs.readFileSync(path.join(dir, file), 'utf8');
      const trail = /<ol class="breadcrumb-list">([\s\S]*?)<\/ol>/.exec(html);
      if (!trail) continue;
      breadcrumbTrailsChecked += 1;
      const crumbs = [...trail[1].matchAll(/>([^<>]+)<\/(?:a|span)>/g)]
        .map((m) => m[1].trim())
        .filter(Boolean);
      const seen = new Set();
      for (const crumb of crumbs) {
        if (seen.has(crumb)) {
          fail(`${locale ? `${locale}/` : ''}${file}`,
            `breadcrumb repeats "${crumb}": ${crumbs.join(' > ')}. `
            + 'Each crumb names a different level, so two identical ones mean a '
            + 'page is named after its own parent, or two labels collided in '
            + 'this language.');
          break;
        }
        seen.add(crumb);
      }
    }
  }
}

let survivingFindStrings = 0;

// A translated page must not still contain the English string a translation
// table was written to replace. Whenever it does, the replacement silently
// never fired -- because the table lives in a module that page's builder does
// not import, because the builder hardcodes the English instead of calling
// t(), or because the markup carries "&amp;" where the JSON-LD carries a raw
// "&". All three shapes were live at once: 558 pages served an English phone
// placeholder, 54 served an English schema.org name, and a breadcrumb named
// the area in English under a translated <h1>.
//
// Filter keys are the deliberate exception: data-card-type and friends carry
// the English vocabulary the discovery JS matches on, so they are stripped
// before the scan rather than reported every run.
{
  const dir = path.join(root, 'scripts', 'lib');
  const entries = [];
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => /translations.*\.mjs$/.test(f))
    : [];
  for (const file of files) {
    let mod;
    try {
      mod = await import(pathToFileURL(path.join(dir, file)).href);
    } catch {
      continue;
    }
    for (const value of Object.values(mod)) {
      if (!Array.isArray(value)) continue;
      for (const entry of value) {
        if (!entry || typeof entry.find !== 'string' || entry.find.length <= 25) continue;
        entries.push(entry);
      }
    }
  }
  const stripFilterKeys = (html) => html
    .replace(/ data-[a-z-]+="[^"]*\|[^"]*"/g, '')
    .replace(/ data-card-type="[^"]*"/g, '')
    .replace(/<option value="[^"]*">/g, '<option>');
  const survivors = new Map();
  // dist/ is the last stage: build_dist runs localisation passes of its own
  // on top of the per-locale pages, so a string still English in the repo
  // root may well be translated by the time it deploys. Scan the deployed
  // output when it exists, and fall back to the repo root otherwise.
  const distRoot = path.join(root, 'dist');
  const scanRoot = fs.existsSync(distRoot) ? distRoot : root;
  for (const locale of ENTRY_LOCALES) {
    const localeDir = path.join(scanRoot, locale);
    if (!fs.existsSync(localeDir)) continue;
    const candidates = entries.filter((e) => e[locale] && e[locale] !== e.find);
    for (const file of fs.readdirSync(localeDir).filter((f) => f.endsWith('.html'))) {
      const html = stripFilterKeys(fs.readFileSync(path.join(localeDir, file), 'utf8'));
      for (const entry of candidates) {
        const raw = entry.find.split('&amp;').join('&');
        if (html.includes(entry.find) || (raw !== entry.find && html.includes(raw))) {
          survivingFindStrings += 1;
          const key = `${entry.find.slice(0, 55)}`;
          if (!survivors.has(key)) survivors.set(key, `${locale}/${file}`);
        }
      }
    }
  }
  if (survivors.size) {
    const shown = [...survivors].slice(0, 4).map(([find, where]) => `"${find}" (${where})`);
    fail('locale pages', `${survivors.size} English string(s) a translation table covers are still `
      + `present in translated pages: ${shown.join('; ')}`
      + `${survivors.size > 4 ? `; …and ${survivors.size - 4} more` : ''}. `
      + 'The replacement never fired -- check that the page\'s builder imports that table, '
      + 'calls t() instead of hardcoding, and matches the "&" form the markup actually uses.');
  }
}

let inlineContrastChecked = 0;
// Homepage body text written as rgba(), checked against the ground it actually
// lands on.
//
// .journey-intro was authored at 0.72 alpha against #fffaf3, but the section
// it sits in paints #f7f1e7, and over that darker cream 15px text measures
// 4.43 -- under the 4.5 AA floor by enough for PageSpeed to flag it and little
// enough that nobody would spot it by eye.
//
// The grounds are named per rule rather than derived from the file. A first
// version swept every background the page declares and reported three
// failures that were not failures: a border colour it mistook for text, gold
// on the dark hero, and a card tagline the cascade overrides. Which ground a
// rule lands on needs the cascade to answer, so each pair here was measured
// on the rendered page.
{
  const PAIRS = [
    // selector prefix in the inline CSS, the ground it renders on, its size
    ['#journey .journey-intro', '#f7f1e7', 15]
  ];
  const file = path.join(root, 'pages/nueva-living-home.html');
  if (fs.existsSync(file)) {
    const src = fs.readFileSync(file, 'utf8');
    const channel = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const lum = ([r, g, b]) => 0.2126 * channel(r / 255) + 0.7152 * channel(g / 255) + 0.0722 * channel(b / 255);
    const contrast = (a, b) => {
      const [la, lb] = [lum(a), lum(b)];
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    for (const [selector, ground, size] of PAIRS) {
      const rule = new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{[^}]*?(?:^|[;{\\s])color:\\s*rgba\\(\\s*(\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)\\s*,\\s*([\\d.]+)\\s*\\)`, 'm');
      const m = rule.exec(src);
      if (!m) {
        fail('pages/nueva-living-home.html', `the contrast guard has a pair for "${selector}" but no `
          + `rgba colour declaration to measure. Update the pair list or the rule.`);
        continue;
      }
      inlineContrastChecked += 1;
      const fg = [Number(m[1]), Number(m[2]), Number(m[3])];
      const alpha = Number(m[4]);
      const bg = hex(ground);
      const composite = fg.map((c, i) => c * alpha + bg[i] * (1 - alpha));
      const need = size >= 24 ? 3 : 4.5;
      const got = contrast(composite, bg);
      if (got < need) {
        fail('pages/nueva-living-home.html', `${selector} reaches only ${got.toFixed(2)}:1 over `
          + `${ground} at ${size}px, under the ${need} AA floor.`);
      }
    }
  }
}

let areaHeroChecked = 0;
// Every area guide opens with a photograph of the place, kept in
// assets/liora/areas/ with its licence recorded in SOURCES.md. Casares had
// none and borrowed a developer render from one of its own projects instead,
// so the municipality's guide opened on a computer-generated building and
// looked thinner than the other five for a reason nobody could name.
{
  const file = path.join(root, 'content/nueva-areas.json');
  if (fs.existsSync(file)) {
    const sourcesFile = path.join(root, 'assets/liora/areas/SOURCES.md');
    const sources = fs.existsSync(sourcesFile) ? fs.readFileSync(sourcesFile, 'utf8') : '';
    const offenders = [];
    for (const area of JSON.parse(fs.readFileSync(file, 'utf8'))) {
      areaHeroChecked += 1;
      const image = area.hero?.image || '';
      if (!image.startsWith('assets/liora/areas/')) {
        offenders.push(`${area.slug} opens on ${image || '(no image)'}`);
        continue;
      }
      if (!fs.existsSync(path.join(root, image))) {
        offenders.push(`${area.slug}: ${image} is not on disk`);
        continue;
      }
      if (!sources.includes(path.basename(image))) {
        offenders.push(`${area.slug}: ${path.basename(image)} has no line in areas/SOURCES.md`);
      }
    }
    if (offenders.length) {
      fail('content/nueva-areas.json', `${offenders.length} area guide(s) do not open on their own `
        + `licensed photograph: ${offenders.join('; ')}.`);
    }
  }
}

let areaPlaceNamesChecked = 0;
// The area guides carried the same Spanish place names both with and without
// their accents -- "Doña Julia" in the sub-area list and "Dona Julia" in the
// highlight beside it, on one page. Twenty-six strings across four guides.
// Scoped to this file's display text because the unaccented forms are correct
// elsewhere: "formArea" is the key the CRM stores, and the discovery filter
// matches on an unaccented "Nueva Andalucia".
{
  const PLAIN = [['Bahia de Casares', 'Bahía de Casares'], ['Dona Julia', 'Doña Julia'],
    ['Finca Cortesin', 'Finca Cortesín'], ['Benahavis', 'Benahavís'],
    ['Nueva Andalucia', 'Nueva Andalucía'], ['Malaga', 'Málaga']];
  const file = path.join(root, 'content/nueva-areas.json');
  if (fs.existsSync(file)) {
    const offenders = [];
    const walk = (value, where, key) => {
      if (typeof value === 'string') {
        if (key === 'formArea') return;
        areaPlaceNamesChecked += 1;
        for (const [plain, accented] of PLAIN) {
          const pattern = new RegExp(`(?<![\\p{L}/-])${plain}(?![\\p{L}/-])`, 'u');
          if (pattern.test(value)) offenders.push(`${where}: "${plain}" should be "${accented}"`);
        }
        return;
      }
      if (Array.isArray(value)) { value.forEach((item, i) => walk(item, `${where}[${i}]`, key)); return; }
      if (value && typeof value === 'object') {
        for (const [k, item] of Object.entries(value)) {
          if (k === 'i18n') continue;
          walk(item, `${where}.${k}`, k);
        }
      }
    };
    for (const area of JSON.parse(fs.readFileSync(file, 'utf8'))) walk(area, area.slug, null);
    if (offenders.length) {
      fail('content/nueva-areas.json', `${offenders.length} area-guide string(s) drop a Spanish `
        + `accent the same page uses elsewhere: ${offenders.slice(0, 4).join('; ')}.`);
    }
  }
}

let badgeSpellingChecked = 0;
// The card chrome table is keyed on the exact English string, so
// "Current Release" and "Current release" were two rows with two different
// translations in every language -- "Aktuell fas" on some cards and "Aktuell
// försäljning" on others, for the same badge. Nothing failed, because each
// row matched its own spelling.
{
  const chromeFile = path.join(root, 'scripts/lib/card_chrome_translations.mjs');
  if (fs.existsSync(chromeFile)) {
    const chromeSrc = fs.readFileSync(chromeFile, 'utf8');
    const finds = [...chromeSrc.matchAll(/find: '([^']*)'/g)].map((m) => m[1]);
    const chromeRows = chromeSrc.split('\n').filter((line) => line.includes("find: '"))
      .map((line) => Object.fromEntries(
        [...line.matchAll(/(es|fr|de|ru|ar|nl|pl|sv|no): '([^']*)'/g)].map((m) => [m[1], m[2]])));
    const byFold = new Map();
    for (const find of finds) {
      badgeSpellingChecked += 1;
      const key = find.toLowerCase();
      // A row rewrites the whole matched string, class attribute included, so a
      // replacement carrying a different class silently restyles the element
      // on all nine locales. dev-fact-sub">Current Release did exactly that,
      // turning the phase caption into a badge everywhere but English.
      const findClass = /^([a-z-]+)">/.exec(find)?.[1];
      if (findClass) {
        for (const locale of ['es', 'fr', 'de', 'ru', 'ar', 'nl', 'pl', 'sv', 'no']) {
          const replacementClass = /^([a-z-]+)">/.exec(chromeRows[badgeSpellingChecked - 1]?.[locale] || '')?.[1];
          if (replacementClass && replacementClass !== findClass) {
            fail('scripts/lib/card_chrome_translations.mjs', `the "${find}" row replaces class `
              + `"${findClass}" with "${replacementClass}" in ${locale}, which restyles the `
              + `element on every translated page.`);
            break;
          }
        }
      }
      if (byFold.has(key) && byFold.get(key) !== find) {
        fail('scripts/lib/card_chrome_translations.mjs', `"${byFold.get(key)}" and "${find}" differ `
          + `only in case, so they are two rows for one string and each carries its own `
          + `translation. Keep one spelling.`);
      }
      byFold.set(key, find);
    }
  }
}

let areaProjectsChecked = 0;
// Each area page lists the projects in that area from a hand-kept
// "featuredProjects" array. Nothing tied it to the projects themselves, so a
// new project appeared on the developments page and the map and nowhere on
// the area guide for its own municipality. Nine were missing at once.
{
  const AREA_OF = { marbella: 'marbella', marbellaEast: 'marbella', marbellaCentre: 'marbella',
    goldenMile: 'marbella', sanPedro: 'san-pedro-alcantara', estepona: 'estepona', newGoldenMile: 'estepona',
    casares: 'casares', benahavis: 'benahavis', nuevaAndalucia: 'nueva-andalucia',
    mijasFuengirola: 'mijas-fuengirola', benalmadena: 'benalmadena', torremolinos: 'torremolinos' };
  const areasFile = path.join(root, 'content/nueva-areas.json');
  const projectsDir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(areasFile) && fs.existsSync(projectsDir)) {
    const featured = new Map();
    for (const area of JSON.parse(fs.readFileSync(areasFile, 'utf8'))) {
      featured.set(area.slug, new Set(area.featuredProjects || []));
    }
    const offenders = [];
    for (const entry of fs.readdirSync(projectsDir)) {
      const file = path.join(projectsDir, entry, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      const mapArea = project.location?.mapArea;
      const areaSlug = AREA_OF[mapArea];
      if (!areaSlug) {
        offenders.push(`${project.slug}: mapArea "${mapArea}" belongs to no area page`);
        continue;
      }
      areaProjectsChecked += 1;
      // The overlay merges over the English, so a mapArea copied into a locale overlay wins
      // and puts that locale's map on another town. Seven projects carried "benalmadena" in
      // five overlays for weeks (a translation-memory artefact) with every check green.
      for (const [locale, overlay] of Object.entries(project.i18n || {})) {
        const overlayArea = overlay?.location?.mapArea;
        if (overlayArea !== undefined && overlayArea !== mapArea) {
          offenders.push(`${project.slug} [${locale}]: overlay mapArea "${overlayArea}" differs from "${mapArea}"`);
        }
      }
      if (!featured.get(areaSlug)?.has(project.slug)) {
        offenders.push(`${project.slug} is missing from area-${areaSlug}`);
      }
    }
    if (offenders.length) {
      fail('content/nueva-areas.json', `${offenders.length} project(s) do not appear on the area `
        + `page for their own municipality: ${offenders.slice(0, 4).join('; ')}.`);
    }
  }
}

let landmarkCoordsChecked = 0;
// Every landmark this site quotes a drive time to sits on the Costa del Sol.
// "Los Flamingos Golf" geocoded to Bahía de Banderas in Mexico and sat in
// content/geo/landmarks.json for months: the published distances happened to
// come from an older cached coordinate, so nothing looked wrong, and the next
// re-geocode would have printed a drive time across the Atlantic.
{
  const BOX = { minLat: 36.0, maxLat: 37.2, minLon: -5.7, maxLon: -4.2 };
  const file = path.join(root, 'content/geo/landmarks.json');
  if (fs.existsSync(file)) {
    const offenders = [];
    for (const entry of JSON.parse(fs.readFileSync(file, 'utf8')).landmarks || []) {
      if (!Array.isArray(entry.ll) || entry.ll.length !== 2) continue;
      landmarkCoordsChecked += 1;
      const [lat, lon] = entry.ll;
      if (lat < BOX.minLat || lat > BOX.maxLat || lon < BOX.minLon || lon > BOX.maxLon) {
        offenders.push(`${entry.key} at ${lat}, ${lon}`);
      }
    }
    if (offenders.length) {
      fail('content/geo/landmarks.json', `${offenders.length} landmark(s) sit outside the `
        + `Costa del Sol, so any distance routed to them is meaningless: ${offenders.join('; ')}.`);
    }
  }
}

let translationEntriesChecked = 0;

{
  const dir = path.join(root, 'scripts', 'lib');
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => /translations.*\.mjs$/.test(f))
    : [];
  for (const file of files) {
    let mod;
    try {
      mod = await import(pathToFileURL(path.join(dir, file)).href);
    } catch {
      continue;
    }
    const gaps = new Map();
    for (const value of Object.values(mod)) {
      if (!Array.isArray(value)) continue;
      for (const entry of value) {
        if (!entry || typeof entry !== 'object' || typeof entry.find !== 'string') continue;
        translationEntriesChecked += 1;
        const missing = ENTRY_LOCALES.filter((l) => typeof entry[l] !== 'string');
        if (missing.length) gaps.set(entry.find.slice(0, 60), missing);
      }
    }
    if (gaps.size) {
      const shown = [...gaps].slice(0, 4)
        .map(([find, missing]) => `"${find}" missing ${missing.join(', ')}`);
      fail(`scripts/lib/${file}`, `${gaps.size} entr${gaps.size === 1 ? 'y does' : 'ies do'} not cover `
        + `every locale: ${shown.join('; ')}${gaps.size > 4 ? `; …and ${gaps.size - 4} more` : ''}`);
    }
  }
}

let hiddenRuleChecked = 0;

// An author rule for a bare element or a class beats the user agent's
// `[hidden] { display: none }` whatever its specificity, so the attribute
// stops meaning anything the moment a stylesheet says `img { display: block }`
// or `.card-lightbox { display: flex }`. Both are real rules here, and the bug
// they cause is silent: the element is announced as hidden and drawn anyway.
// Four features had each patched it locally before the layout spins stacked
// twenty-one frames on one square. Every stylesheet that can be the whole
// stylesheet for a page now has to carry the rule once, with enough weight.
{
  const sheets = ['assets/liora/liora-pages.css', 'assets/liora/nueva-system.css'];
  // Bare `[hidden]`, not `.something[hidden]`: a rule scoped to one class is
  // the per-feature patch this guard exists to stop.
  const wanted = /(?:^|[},;])\s*\[hidden\]\s*\{[^}]*display:\s*none\s*!important/;
  for (const sheet of sheets) {
    const file = path.join(root, sheet);
    if (!fs.existsSync(file)) continue;
    hiddenRuleChecked += 1;
    const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    if (!wanted.test(css)) {
      fail(sheet, 'carries no `[hidden] { display: none !important }` rule, so any element it '
        + 'gives a display value to goes on showing when JavaScript sets the hidden attribute.');
    }
  }
}

let areaRuleCopyChecked = 0;

// Which area a project belongs to was decided twice: once in
// build_property_pages.mjs for the nine locale pages and once in
// build_dist.mjs for the English one. A branch added to one and not the other
// gave a project two different areas, silently, and both files carried a
// comment asking the next person to remember. The rules now live in
// scripts/lib/project_area.mjs, and this stops either file from quietly
// growing its own copy again: the place-name tests belong to the table.
{
  const owner = 'scripts/lib/project_area.mjs';
  const readers = ['scripts/build_property_pages.mjs', 'scripts/build_dist.mjs'];
  const tells = ['nueva andaluc', 'benahav', 'new golden mile', 'benalmad', 'marbella east'];
  for (const file of readers) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) continue;
    areaRuleCopyChecked += 1;
    const source = fs.readFileSync(full, 'utf8');
    const found = tells.filter((tell) => source.includes(`'${tell}'`) || source.includes(`"${tell}"`));
    if (found.length) {
      fail(file, `tests for the place name(s) ${found.map((f) => `"${f}"`).join(', ')} itself. Area `
        + `routing belongs to ${owner}; a second copy here is how one project ends up with two areas.`);
    }
  }
}

let crmAreaChecked = 0;

// The area a lead is filed under in the CRM was typed by hand per project and
// had drifted to twelve spellings for seven places: "estepona" beside
// "Estepona", "Nueva Andalucía" beside "nueva-andalucia", and every San Pedro
// and Nueva Andalucia project simply filed as "marbella". Nothing on the site
// showed a symptom; the damage was in the CRM, where one area arrived as
// several. It now comes from the same rules table the breadcrumb and the page
// title use, so a project cannot be one place on the page and another in the
// pipeline.
{
  const dir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(dir)) {
    const offenders = [];
    for (const slug of fs.readdirSync(dir)) {
      const file = path.join(dir, slug, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!project.crm) continue;
      crmAreaChecked += 1;
      const want = projectAreaRule(project).englishLabel;
      if (project.crm.area !== want) {
        offenders.push(`${slug}: crm.area is ${JSON.stringify(project.crm.area)}, the page says "${want}"`);
      }
    }
    if (offenders.length) {
      fail('content/liora-projects', `${offenders.length} project(s) file leads under a different area than the `
        + `page shows: ${offenders.slice(0, 4).join('; ')}.`);
    }
  }
}

let areaDisplayNameChecked = 0;

// Every area the discovery filter can name has a display name.
//
// The (since retired) viewing panel labelled each project with its area, out of a table that
// had five of the seven filter slugs in it. The two it was missing fell
// through to the project's own card label, so the five San Pedro schemes
// introduced themselves as "Guadalmina Golf, Marbella", "Cortijo Blanco",
// "Marbella West", "San Pedro Alcántara" and "San Pedro": five names for the
// area whose whole job here is to group them. Nothing failed, because the
// fallback always produces a string. A sixth area added to the filter
// tomorrow would do the same thing again, so the slugs are checked against
// the table rather than against a list written out here.
//
// The table also existed twice, dead in build_property_pages.mjs and live in
// the since-deleted lib/viewing.mjs, which is how it came to be short in the
// first place.
{
  const dir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(dir)) {
    const missing = new Map();
    for (const slug of fs.readdirSync(dir)) {
      const file = path.join(dir, slug, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      const area = project.discovery?.area;
      if (!area) continue;
      areaDisplayNameChecked += 1;
      if (!AREA_DISPLAY_NAMES[area]) {
        if (!missing.has(area)) missing.set(area, []);
        missing.get(area).push(slug);
      }
    }
    if (missing.size) {
      const lines = [...missing].map(([area, slugs]) => `${area} (${slugs.length} project(s), e.g. ${slugs[0]})`);
      fail('scripts/lib/project_area.mjs', `AREA_DISPLAY_NAMES has no entry for ${lines.join('; ')}. `
        + `Those projects fall back to their own card label, so one area gets a different name per project.`);
    }
  }

  // And no builder keeps its own copy of the names.
  for (const file of ['scripts/build_property_pages.mjs']) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) continue;
    const source = fs.readFileSync(full, 'utf8');
    if (/AREA_DISPLAY_NAMES\s*=/.test(source)) {
      fail(file, 'declares its own AREA_DISPLAY_NAMES. The names belong to scripts/lib/project_area.mjs; '
        + 'a second copy is how this table came to be missing two areas.');
    }
  }
}

let metricLabelChecked = 0;

// One English metric label has one word per language.
//
// The overview grid's row labels are written per project, so the same
// English label drifted into synonyms: "Collection" was Ensemble, Programme
// and Collection in French and Kolekcja, Inwestycja and Zespol in Polish,
// and "Terraces" was simply left in English on two projects while seven
// others translated it. Each page read fine on its own, which is why none of
// this ever surfaced -- you only see it by putting the projects side by side,
// which is exactly what the developments grid does.
//
// The rule is narrow on purpose: it compares a label only against the same
// English label on other projects, so a genuine loanword is fine as long as
// every project uses it. It does not police the values beside the labels,
// which are prose and legitimately differ.
{
  const dir = path.join(root, 'content', 'liora-projects');
  const seen = new Map();
  if (fs.existsSync(dir)) {
    for (const slug of fs.readdirSync(dir)) {
      const file = path.join(dir, slug, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      const english = project.overview?.metrics;
      if (!Array.isArray(english)) continue;
      for (const locale of ATTR_LOCALES) {
        const rows = project.i18n?.[locale]?.overview?.metrics;
        if (!Array.isArray(rows) || rows.length !== english.length) continue;
        for (const [index, row] of english.entries()) {
          const label = row?.[0];
          const translated = rows[index]?.[0];
          if (typeof label !== 'string' || typeof translated !== 'string') continue;
          metricLabelChecked += 1;
          const key = `${locale}\u0000${label}`;
          if (!seen.has(key)) seen.set(key, new Map());
          if (!seen.get(key).has(translated)) seen.get(key).set(translated, slug);
        }
      }
    }
  }
  const offenders = [];
  for (const [key, forms] of seen) {
    if (forms.size < 2) continue;
    const [locale, label] = key.split('\u0000');
    const spelled = [...forms].map(([form, slug]) => `${JSON.stringify(form)} (${slug})`);
    offenders.push(`${locale} writes "${label}" as ${spelled.join(' and ')}`);
  }
  if (offenders.length) {
    fail('content/liora-projects', `${offenders.length} metric label(s) have more than one form in the same `
      + `language, so the same row reads differently from one project to the next: `
      + `${offenders.slice(0, 3).join('; ')}.`);
  }
}

let indexFactsChecked = 0;

// The developments index counts what it actually lists.
//
// Its title resolved {count} from the live project list; the description
// beside it was written out longhand and never did. It advertised "30
// developments" and "guide prices from EUR 305,000" to every search result
// while the title said 47 and the cheapest project had fallen to EUR 274,000,
// and nothing failed, because both were well-formed sentences.
{
  const file = path.join(dist, 'developments.html');
  const dir = path.join(root, 'content', 'liora-projects');
  if (fs.existsSync(file) && fs.existsSync(dir)) {
    const projects = fs.readdirSync(dir)
      .map((slug) => path.join(dir, slug, 'project.json'))
      .filter((f) => fs.existsSync(f))
      .map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
    const prices = projects
      .map((project) => Number(project.discovery?.price))
      .filter((value) => Number.isFinite(value) && value > 0);
    const html = fs.readFileSync(file, 'utf8');
    const description = (html.match(/<meta name="description" content="([^"]+)"/) || [])[1] || '';
    const title = (html.match(/<title>([^<]*)</) || [])[1] || '';
    for (const [label, text] of [['title', title], ['description', description]]) {
      const counts = [...text.matchAll(/(?<![\d,€])(\d{1,3})(?![\d,])/g)].map((m) => Number(m[1]));
      if (!counts.length) continue;
      indexFactsChecked += 1;
      if (!counts.includes(projects.length)) {
        fail('dist/developments.html', `the ${label} says ${JSON.stringify(text.trim())} but the site `
          + `publishes ${projects.length} projects. The number belongs to the project list, not to a `
          + `sentence someone has to remember to update.`);
      }
    }
    // The same description in every other locale. The Arabic one was written
    // out longhand with "30" and "305,000 €" in it and stayed that way while
    // the English beside it learned to count, because only the English file
    // was ever compared with the project list.
    for (const locale of fs.readdirSync(dist, { withFileTypes: true })
      .filter((e) => e.isDirectory() && /^[a-z]{2}$/.test(e.name)).map((e) => e.name)) {
      const localised = path.join(dist, locale, 'developments.html');
      if (!fs.existsSync(localised)) continue;
      const text = (fs.readFileSync(localised, 'utf8').match(/<meta name="description" content="([^"]+)"/) || [])[1] || '';
      const counts = [...text.matchAll(/(?<![\d,.€])(\d{1,3})(?![\d,.])/g)].map((m) => Number(m[1]));
      if (!counts.length) continue;
      indexFactsChecked += 1;
      if (!counts.includes(projects.length)) {
        fail(`dist/${locale}/developments.html`, `the description says ${JSON.stringify(text.trim())} but the site `
          + `publishes ${projects.length} projects.`);
      }
    }
    const money = [...description.matchAll(/€([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, '')));
    if (money.length && prices.length) {
      indexFactsChecked += 1;
      const min = Math.min(...prices);
      if (!money.includes(min)) {
        fail('dist/developments.html', `the description quotes ${money.map((v) => `€${v.toLocaleString('en-US')}`).join(', ')} `
          + `but the cheapest published project is €${min.toLocaleString('en-US')}.`);
      }
    }
  }
}

let scriptMixChecked = 0;

// A translation uses its own alphabet.
//
// A Cyrillic "\u0430" is indistinguishable from a Latin "a" on screen, so one
// that lands in a Polish sentence looks perfect and is wrong everywhere it
// matters: search does not match it, the word breaks in fonts without
// Cyrillic coverage, and a copy-paste into a contract carries it along. Two
// arrived in this project the day it was written, from a keyboard switch
// mid-sentence, and nothing anywhere else would have noticed.
//
// Each locale is checked only against the alphabets it never uses, so Spanish
// accents, Polish diacritics and the Arabic and Russian overlays themselves
// are all untouched.
{
  const CYRILLIC = /[\u0400-\u04FF]/;
  const ARABIC = /[\u0600-\u06FF\u0750-\u077F]/;
  const FORBIDDEN = {
    es: [['Cyrillic', CYRILLIC], ['Arabic', ARABIC]],
    fr: [['Cyrillic', CYRILLIC], ['Arabic', ARABIC]],
    de: [['Cyrillic', CYRILLIC], ['Arabic', ARABIC]],
    nl: [['Cyrillic', CYRILLIC], ['Arabic', ARABIC]],
    pl: [['Cyrillic', CYRILLIC], ['Arabic', ARABIC]],
    no: [['Cyrillic', CYRILLIC], ['Arabic', ARABIC]],
    sv: [['Cyrillic', CYRILLIC], ['Arabic', ARABIC]],
    ru: [['Arabic', ARABIC]],
    ar: [['Cyrillic', CYRILLIC]]
  };
  const dir = path.join(root, 'content', 'liora-projects');
  const offenders = [];
  const walk = (node, visit) => {
    if (typeof node === 'string') visit(node);
    else if (Array.isArray(node)) node.forEach((v) => walk(v, visit));
    else if (node && typeof node === 'object') Object.values(node).forEach((v) => walk(v, visit));
  };
  if (fs.existsSync(dir)) {
    for (const slug of fs.readdirSync(dir)) {
      const file = path.join(dir, slug, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const [locale, rules] of Object.entries(FORBIDDEN)) {
        const overlay = project.i18n?.[locale];
        if (!overlay) continue;
        walk(overlay, (text) => {
          scriptMixChecked += 1;
          for (const [name, re] of rules) {
            if (re.test(text)) {
              offenders.push(`${slug} [${locale}] has ${name} letters in ${JSON.stringify(text.slice(0, 60))}`);
              break;
            }
          }
        });
      }
    }
  }
  if (offenders.length) {
    fail('content/liora-projects', `${offenders.length} translated string(s) mix in letters from another `
      + `alphabet, which look identical on screen but break search and font coverage: `
      + `${offenders.slice(0, 3).join('; ')}.`);
  }
}

let shareImageChecked = 0;
let ownPreviewChecked = 0;
const shareManifestFile = path.join(root, 'content', 'share-images.json');
const shareManifest = fs.existsSync(shareManifestFile)
  ? JSON.parse(fs.readFileSync(shareManifestFile, 'utf8'))
  : {};

// Every URL is shared with its own picture, small enough to be shown.
//
// WhatsApp quietly drops a preview image it finds too heavy: Design Hills and
// Ocho de Oro went out as bare links while Tyrian, a little lighter, came
// through. And thirty-eight pages without a picture of their own all shared one
// stock terrace, so in a chat every guide looked like every other. Each page in
// dist (bar 404 and thank-you) must point og:image at assets/liora/share/<page>.jpg,
// the file must exist and be at most 300 KB, no two pages may share the same
// bytes, and a translation must preview with its English page's picture.
// A new page fails here until `python3 scripts/make_share_images.py` has run.
if (fs.existsSync(dist)) {
  const skip = new Set(['404.html', 'thank-you.html']);
  const missing = [];
  const heavy = [];
  const seen = new Map();
  const twins = [];
  const drift = [];
  const ogOf = (file) => {
    const m = fs.readFileSync(file, 'utf8').match(/<meta property="og:image" content="([^"]+)"/);
    return m ? m[1].split('?')[0] : null;
  };
  for (const page of fs.readdirSync(dist).filter((f) => f.endsWith('.html') && !skip.has(f))) {
    ownPreviewChecked += 1;
    const og = ogOf(path.join(dist, page));
    const want = `${CANONICAL_HOST}/assets/liora/share/${page.replace(/\.html$/, '.jpg')}`;
    if (og !== want) { missing.push(`${page} shares ${og ? og.replace(/^https?:\/\/[^/]+\//, '') : 'nothing'}`); continue; }
    const rel = `assets/liora/share/${page.replace(/\.html$/, '.jpg')}`;
    const file = path.join(root, rel);
    if (!fs.existsSync(file)) { missing.push(`${page}: ${rel} does not exist`); continue; }
    const bytes = fs.readFileSync(file);
    if (bytes.length > 300_000) heavy.push(`${rel} is ${Math.round(bytes.length / 1024)} KB`);
    const sha = createHash('sha256').update(bytes).digest('hex');
    if (seen.has(sha)) twins.push(`${page} and ${seen.get(sha)}`);
    else seen.set(sha, page);
    for (const locale of ATTR_LOCALES) {
      const localeFile = path.join(dist, locale, page);
      if (!fs.existsSync(localeFile)) continue;
      ownPreviewChecked += 1;
      const other = ogOf(localeFile);
      if (other !== want) drift.push(`${locale}/${page} shares ${other ? other.split('/').pop() : 'nothing'}`);
    }
  }
  if (missing.length) {
    fail('content/share-images.json', `${missing.length} page(s) have no link-preview picture of their own; `
      + `run python3 scripts/make_share_images.py and rebuild: ${missing.slice(0, 4).join('; ')}.`);
  }
  if (heavy.length) {
    fail('assets/liora/share', `${heavy.length} link-preview picture(s) over 300 KB, which WhatsApp drops: ${heavy.slice(0, 4).join('; ')}.`);
  }
  if (twins.length) {
    fail('assets/liora/share', `${twins.length} pair(s) of pages preview with the same picture: ${twins.slice(0, 4).join('; ')}.`);
  }
  if (drift.length) {
    fail('assets/liora/share', `${drift.length} translated page(s) preview with a different picture from their English page: ${drift.slice(0, 4).join('; ')}.`);
  }
}

// A project page is shared with a picture of that project.
//
// og:image was authored twice: build_property_pages.mjs put the project's own
// hero on the nine locale pages, and build_dist.mjs left the English page to
// fall through to the site-wide default. So every one of the forty-six
// developments shared -- WhatsApp, Slack, Facebook, iMessage -- as the same
// stock rooftop terrace that belongs to none of them, while the Spanish
// version of the same URL showed the right house. Nothing was broken enough
// to fail: both tags were present, well-formed and pointed at a real file.
//
// Two things are checked, because either alone would have missed it: the
// image must live under that project's own asset folder, and the English page
// and its locale siblings must name the same one.
{
  const pages = fs.existsSync(dist)
    ? fs.readdirSync(dist).filter((f) => /^property-.+\.html$/.test(f))
    : [];
  const stock = [];
  const split = [];
  const ogImage = (file) => {
    const html = fs.readFileSync(file, 'utf8');
    const m = html.match(/<meta property="og:image" content="([^"]+)"/);
    return m ? m[1] : null;
  };
  for (const page of pages) {
    const slug = page.replace(/^property-/, '').replace(/\.html$/, '');
    const english = ogImage(path.join(dist, page));
    if (!english) continue;
    shareImageChecked += 1;
    // The preview itself is a small copy under assets/liora/share; what it was
    // cut from is recorded in the manifest, and that must be the project's own.
    const shareSource = shareManifest[page]?.source || english;
    if (!shareSource.includes(`projects/${slug}/`)) {
      stock.push(`${page} shares ${english.replace(/^https?:\/\/[^/]+\//, '')}`);
    }
    for (const locale of ATTR_LOCALES) {
      const localeFile = path.join(dist, locale, page);
      if (!fs.existsSync(localeFile)) continue;
      shareImageChecked += 1;
      const other = ogImage(localeFile);
      if (other && other !== english) {
        split.push(`${page}: English shares ${english.split('/').pop()}, ${locale} shares ${other.split('/').pop()}`);
      }
    }
  }
  if (stock.length) {
    fail('dist', `${stock.length} project page(s) share an image from outside their own project folder, so the `
      + `link preview shows somebody else's building: ${stock.slice(0, 3).join('; ')}.`);
  }
  if (split.length) {
    fail('dist', `${split.length} project page(s) show one image in English and another in a translation: `
      + `${split.slice(0, 3).join('; ')}.`);
  }
}

let distanceRowsChecked = 0;

// location.distances is a positional array, so a locale overlay that has
// drifted does not fall back to English -- it replaces the table wholesale.
// Jardin del Mar had seven rows in English and six stale ones in Spanish,
// French, German, Russian and Arabic, left behind by an English update. The
// result was not a translation problem: readers of those five languages were
// told Puerto Banus was 20 km away while English readers were told 10.1, from
// the same page. Row counts have to match, and the figures have to be the
// same figures.
{
  const dir = path.join(root, 'content', 'liora-projects');
  // Compared as numbers, not as strings: Arabic spells "one minute" as a word
  // and writes only the 15 in "1 hour 15 minutes", which is right. What must
  // never happen is a translated figure the English does not contain at all.
  const numbers = (value) => (String(value).match(/\d+/g) || []);
  if (fs.existsSync(dir)) {
    const offenders = [];
    for (const slug of fs.readdirSync(dir)) {
      const file = path.join(dir, slug, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      const english = project.location?.distances;
      if (!Array.isArray(english) || !english.length) continue;
      for (const [locale, overlay] of Object.entries(project.i18n || {})) {
        const rows = overlay?.location?.distances;
        if (!Array.isArray(rows)) continue;
        distanceRowsChecked += 1;
        if (rows.length !== english.length) {
          offenders.push(`${slug} [${locale}]: ${rows.length} rows against ${english.length} in English`);
          continue;
        }
        const drifted = english.findIndex((row, index) => {
          const source = new Set(numbers(row[1]));
          return numbers(rows[index]?.[1]).some((n) => !source.has(n));
        });
        if (drifted >= 0) {
          offenders.push(`${slug} [${locale}] row ${drifted + 1}: `
            + `"${rows[drifted]?.[1]}" against "${english[drifted][1]}"`);
        }
      }
    }
    if (offenders.length) {
      fail('content/liora-projects', `${offenders.length} translated distance table(s) do not match the `
        + `English one: ${offenders.slice(0, 4).join('; ')}.`);
    }
  }
}

let walkthroughChecked = 0;

// A walkthrough joins a floor plan to its photographs by coordinates and
// paths, and no other guard reads either: the structural-field guard below
// checks that a localized page still holds the English `src`, and the image
// guards check the gallery, but a rectangle that has slid off its plan, a
// photograph that is no longer in the gallery (so the page would print it with
// no alt text), or a room a translator left out would all build green and
// ship. Rectangles are in the plan image's own pixels, an area is the figure
// printed on the plan, a photograph is named by its gallery path, and every
// locale overlay carries a name for every room and a text wherever English has
// one.
{
  const dir = path.join(root, 'content', 'liora-projects');
  const offenders = [];
  if (fs.existsSync(dir)) {
    for (const slug of fs.readdirSync(dir)) {
      const file = path.join(dir, slug, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      const walkthrough = project.walkthrough;
      if (!walkthrough) continue;
      const gallery = new Set((project.media?.items || []).map((item) => item.src));
      walkthrough.floors.forEach((floor, floorIndex) => {
        const { src, width, height } = floor.image || {};
        if (!src || !fs.existsSync(path.join(root, src))) {
          offenders.push(`${slug} floor ${floorIndex}: plan ${src || '(none)'} is not on disk`);
        }
        floor.rooms.forEach((room, roomIndex) => {
          walkthroughChecked += 1;
          const label = `${slug} floor ${floorIndex} room ${roomIndex} (${room.name})`;
          const [x, y, w, h] = room.rect || [];
          if (![x, y, w, h].every(Number.isFinite) || x < 0 || y < 0 || w <= 0 || h <= 0
            || x + w > width || y + h > height) {
            offenders.push(`${label}: rectangle ${JSON.stringify(room.rect)} is not inside the ${width}x${height} plan`);
          }
          for (const area of room.areas || []) {
            if (!/^\d+(\.\d{1,2})?$/.test(area)) offenders.push(`${label}: area "${area}" is not a plain figure`);
          }
          for (const photo of room.photos || []) {
            if (!gallery.has(photo)) offenders.push(`${label}: photograph ${photo} is not in the gallery`);
          }
          for (const [locale, overlay] of Object.entries(project.i18n || {})) {
            const translated = overlay.walkthrough?.floors?.[floorIndex]?.rooms?.[roomIndex];
            if (!translated?.name) offenders.push(`${label}: no name in ${locale}`);
            else if (room.text && !translated.text) offenders.push(`${label}: no text in ${locale}`);
          }
        });
      });
    }
  }
  if (offenders.length) {
    fail('content/liora-projects', `${offenders.length} walkthrough problem(s): ${offenders.slice(0, 4).join('; ')}.`);
  }
}

let overlayStructuralChecked = 0;

// A locale overlay only ever restates the prose of an item; the structural
// fields around it -- an image src, a unit's floorplan, a timeline point's
// milestone flag -- are the same in every language and are not repeated.
// localizeProject used to replace an overlay array wholesale, so those fields
// simply vanished on the nine locale builds: every translated property page
// shipped with no floorplans, no gallery images and an empty payment
// schedule, and nothing failed because an absent field renders as nothing.
// The merge is element-wise now, and this is the proof: whatever English
// holds at one of these paths, the localized project has to hold too.
{
  const dir = path.join(root, 'content', 'liora-projects');
  const STRUCTURAL = new Set(['src', 'floorplan', 'href', 'width', 'height', 'milestone', 'icon']);
  const collect = (value, prefix, into) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => collect(item, `${prefix}[${index}]`, into));
    } else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) {
        if (key === 'i18n') continue;
        if (STRUCTURAL.has(key)) into.set(`${prefix}.${key}`, JSON.stringify(item));
        else collect(item, `${prefix}.${key}`, into);
      }
    }
    return into;
  };
  if (fs.existsSync(dir)) {
    const offenders = [];
    for (const slug of fs.readdirSync(dir)) {
      const file = path.join(dir, slug, 'project.json');
      if (!fs.existsSync(file)) continue;
      const project = JSON.parse(fs.readFileSync(file, 'utf8'));
      const english = collect(project, '', new Map());
      for (const locale of Object.keys(project.i18n || {})) {
        const localized = collect(localizeProject(project, locale), '', new Map());
        for (const [key, value] of english) {
          overlayStructuralChecked += 1;
          if (localized.get(key) !== value) {
            offenders.push(`${slug} [${locale}]${key}: ${localized.get(key) ?? 'missing'} against ${value}`);
          }
        }
      }
    }
    if (offenders.length) {
      fail('content/liora-projects', `${offenders.length} structural field(s) are lost when a project is `
        + `localized: ${offenders.slice(0, 4).join('; ')}.`);
    }
  }
}

let unitRatioChecked = 0;

// Casares Costa shipped a card reading "25 of 25 left". Nobody had counted the
// scheme: crm.totalUnits had been set from the length of the project's own
// availability table, so the ratio was the same number twice and the card
// asserted that not one home had sold. A count we read off a release list is
// evidence about that list, not about the whole development, so a card only
// prints a ratio when the total is genuinely larger than what is left. Both
// numbers are read back out of the rendered card here, in every language,
// because the English source is only one of ten places this renders.
{
  const RATIO = /<span class="dev-(?:badge-units|fact-value)">([^<]*\d[^<]*)<\/span>/g;
  const offenders = [];
  const pages = [];
  for (const entry of fs.readdirSync(dist, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.html')) pages.push(entry.name);
    else if (entry.isDirectory() && /^[a-z]{2}$/.test(entry.name)) {
      for (const name of fs.readdirSync(path.join(dist, entry.name))) {
        if (name.endsWith('.html')) pages.push(path.join(entry.name, name));
      }
    }
  }
  for (const file of pages) {
    const html = fs.readFileSync(path.join(dist, file), 'utf8');
    for (const [, text] of html.matchAll(RATIO)) {
      const numbers = (text.match(/\d+/g) || []).map(Number);
      if (numbers.length !== 2) continue;
      unitRatioChecked += 1;
      if (numbers[0] === numbers[1] && numbers[0] > 1) {
        offenders.push(`${file}: "${text.trim()}"`);
      }
    }
  }
  if (offenders.length) {
    fail('cards', `${offenders.length} card(s) claim every home in the scheme is still `
      + `available: ${[...new Set(offenders)].slice(0, 4).join('; ')}.`);
  }
}

let dropdownDecorationChecked = 0;

// The area dropdown's options are anchors inside `.nav-links`, so every
// decoration written for a top-level nav item lands on them too. The hover
// underline is pinned to `left: 0; right: 0`, which on a full-width dropdown
// option ran a gold line across the whole panel and below its padding box --
// a highlight visibly escaping the menu. The cancel has to carry an id for
// the homepage's own `#nav .nav-links a:hover::after`, and has to name both
// nav shells, because `#nav` is the homepage and `.site-nav` is every other
// page type. Checked here rather than trusted, because the rule is invisible
// until someone hovers a menu.
{
  const sheet = 'assets/liora/nueva-nav-interactions.css';
  const file = path.join(root, sheet);
  if (fs.existsSync(file)) {
    const css = fs.readFileSync(file, 'utf8');
    // The block that cancels them, whatever else it lists.
    const block = css.match(/([^{}]*\.nav-dropdown-option::(?:before|after)[^{}]*)\{([^}]*)\}/);
    const selectors = block ? block[1] : '';
    const body = block ? block[2] : '';
    const missing = [];
    if (!block) missing.push('no rule cancels the pseudo-elements at all');
    else {
      if (!/content\s*:\s*none/.test(body)) missing.push('the rule does not set content: none');
      for (const shell of ['#nav', '.site-nav']) {
        for (const pseudo of ['::before', '::after']) {
          const wanted = `${shell} .nav-links .nav-dropdown-option${pseudo}`;
          dropdownDecorationChecked += 1;
          if (!selectors.includes(wanted)) missing.push(`no "${wanted}"`);
        }
      }
    }
    if (missing.length) {
      fail(sheet, `the nav dropdown would inherit the top-level hover underline: ${missing.join('; ')}.`);
    }
  }
}

let mapGuardChecked = 0;

// The map view on the developments page.
//
// It is a second renderer of data that lives elsewhere, which is the shape
// every enumeration here has gone stale in. Each fact below is read from its
// authority rather than listed a second time:
//   - Leaflet and protomaps-leaflet are vendored (assets/liora/vendor/,
//     recorded in VENDOR.json) and the base map is a PMTiles archive on this
//     site, so the map makes no request to any third party. The files, their
//     hashes, the script's constants and the copies in dist must agree, and
//     the vendored Leaflet must be byte-identical to the one the project pages
//     pin from unpkg in scripts/lib/location_map.mjs.
//   - The tile archive is named once, and the attribution cannot be left behind.
//   - A pin is only as good as data-lat/data-lng on its card, and those come
//     from project.json location.site. A project with coordinates and a card
//     without them would silently vanish from the map; a card with coordinates
//     the project does not have would be an invented pin.
//   - Every locale page carries every map string, so nothing falls back to
//     English on a translated page.
{
  const mapJs = fs.readFileSync(path.join(root, 'assets/liora/liora-discovery-map.js'), 'utf8');
  const locSource = fs.readFileSync(path.join(root, 'scripts/lib/location_map.mjs'), 'utf8');
  const pinned = (name) => new RegExp(`${name} = '([^']+)'`).exec(locSource)?.[1];
  const inMap = (name) => new RegExp(`var ${name} = '([^']+)'`).exec(mapJs)?.[1];
  const mapFile = 'assets/liora/liora-discovery-map.js';
  const sha384 = (file) => `sha384-${createHash('sha384').update(fs.readFileSync(path.join(root, file))).digest('base64')}`;

  // The map is self-hosted: Leaflet and protomaps-leaflet are vendored, the
  // base map is a PMTiles archive on this site. VENDOR.json is the record of
  // what was vendored; the map script's constants, the files on disk and the
  // copies in dist must all agree with it, and with the Leaflet that the
  // project-page maps load from unpkg (same version, same bytes).
  const vendor = JSON.parse(fs.readFileSync(path.join(root, 'assets/liora/vendor/VENDOR.json'), 'utf8'));
  const vendorDir = 'assets/liora/vendor';
  const sriConstant = {
    'leaflet/leaflet.js': 'LEAFLET_JS_SRI',
    'leaflet/leaflet.css': 'LEAFLET_CSS_SRI',
    'protomaps-leaflet/protomaps-leaflet.js': 'PROTOMAPS_JS_SRI'
  };
  for (const [pkg, constPrefix] of [['leaflet', 'LEAFLET'], ['protomaps-leaflet', 'PROTOMAPS']]) {
    mapGuardChecked += 1;
    if (inMap(`${constPrefix}_VERSION`) !== vendor[pkg]?.version) {
      fail(mapFile, `${constPrefix}_VERSION (${inMap(`${constPrefix}_VERSION`)}) is not the version recorded in ${vendorDir}/VENDOR.json (${vendor[pkg]?.version}).`);
    }
    for (const [rel, recorded] of Object.entries(vendor[pkg]?.files || {})) {
      const file = `${vendorDir}/${rel}`;
      mapGuardChecked += 1;
      if (!fs.existsSync(path.join(root, file))) {
        fail(file, 'vendored map file is missing.');
        continue;
      }
      const actual = sha384(file);
      if (actual !== recorded) fail(file, `hash ${actual} differs from VENDOR.json (${recorded}): the file was edited or replaced without updating the record.`);
      if (inMap(sriConstant[rel]) !== recorded) fail(mapFile, `${sriConstant[rel]} (${inMap(sriConstant[rel])}) differs from VENDOR.json for ${rel} (${recorded}).`);
      const built = path.join(dist, file);
      if (!fs.existsSync(built)) fail(file, 'vendored map file is not in dist (add it to assetFiles in scripts/build_dist.mjs).');
      else if (sha384(path.relative(root, built)) !== recorded) fail(file, 'the copy in dist differs from the vendored file.');
    }
  }
  // Equivalent of the old "same Leaflet as the project pages" guard: the
  // project-page maps still load Leaflet from unpkg with these hashes, and the
  // vendored copy must be byte-identical so both maps behave the same.
  for (const name of ['LEAFLET_VERSION', 'LEAFLET_CSS_SRI', 'LEAFLET_JS_SRI']) {
    mapGuardChecked += 1;
    if (!pinned(name) || inMap(name) !== pinned(name)) {
      fail(mapFile, `${name} (${inMap(name)}) is not the value pinned in scripts/lib/location_map.mjs (${pinned(name)}).`);
    }
  }
  for (const [rel, file] of [['LICENSES.txt', `${vendorDir}/LICENSES.txt`], ['leaflet LICENSE', `${vendorDir}/leaflet/LICENSE`], ['protomaps-leaflet LICENSE', `${vendorDir}/protomaps-leaflet/LICENSE`]]) {
    mapGuardChecked += 1;
    if (!fs.existsSync(path.join(root, file))) fail(file, `${rel} is missing: the BSD licences require the notice to travel with the code.`);
  }

  // No third party in the developments map. Every absolute URL in the script
  // must be an attribution link (not fetched) or the SVG namespace; a tile
  // server, CDN or analytics host fails the audit.
  mapGuardChecked += 1;
  const allowedUrls = ['https://www.openstreetmap.org/copyright', 'https://protomaps.com', 'http://www.w3.org/2000/svg'];
  for (const [url] of mapJs.matchAll(/https?:\/\/[^\s'")<>]+/g)) {
    if (!allowedUrls.includes(url)) fail(mapFile, `third-party URL ${url}: the developments map must make no request to any host but this site.`);
  }
  // The tile source is named in exactly one constant, and it is a file here.
  mapGuardChecked += 1;
  const tileNames = mapJs.match(/\.pmtiles/g) || [];
  if (tileNames.length !== 1 || !/var TILES_URL = new URL\('tiles\/costa-del-sol\.pmtiles', BASE\)/.test(mapJs)) {
    fail(mapFile, `the tile archive must be named in exactly one constant (TILES_URL, a path on this site); found ${tileNames.length} mention(s).`);
  }
  // Attribution stays visible and correct.
  mapGuardChecked += 1;
  const attribution = /var ATTRIBUTION = ([\s\S]*?);\n/.exec(mapJs)?.[1] || '';
  if (!attribution.includes('https://www.openstreetmap.org/copyright') || !attribution.includes('https://protomaps.com') || !/OpenStreetMap/.test(attribution)) {
    fail(mapFile, 'ATTRIBUTION must credit OpenStreetMap contributors (linking openstreetmap.org/copyright) and Protomaps (linking protomaps.com).');
  }

  // The archive exists, is a PMTiles v3 vector file, is copied byte for byte
  // into dist, and its zoom range is what the script believes it is.
  const tilesRel = vendor.tiles?.file || 'assets/liora/tiles/costa-del-sol.pmtiles';
  const tilesSrc = path.join(root, tilesRel);
  const tilesDist = path.join(dist, tilesRel);
  mapGuardChecked += 1;
  if (!fs.existsSync(tilesSrc)) {
    fail(tilesRel, 'the base-map archive is missing.');
  } else {
    const fd = fs.openSync(tilesSrc, 'r');
    const header = Buffer.alloc(127);
    fs.readSync(fd, header, 0, 127, 0);
    fs.closeSync(fd);
    if (header.toString('latin1', 0, 7) !== 'PMTiles' || header[7] !== 3) fail(tilesRel, 'not a PMTiles version 3 archive.');
    if (header[99] !== 1) fail(tilesRel, `tile type ${header[99]}: the map style expects vector tiles (1, MVT).`);
    const dataMax = Number(/var DATA_MAX_ZOOM = (\d+);/.exec(mapJs)?.[1]);
    if (header[101] !== dataMax) fail(mapFile, `DATA_MAX_ZOOM (${dataMax}) is not the archive's max zoom (${header[101]}).`);
    const maxZoom = Number(/var MAX_ZOOM = (\d+);/.exec(mapJs)?.[1]);
    if (!(maxZoom >= dataMax && maxZoom <= dataMax + 2)) fail(mapFile, `MAX_ZOOM (${maxZoom}) must be at most two levels beyond the archive's data (${dataMax}): further than that is a blown-up vector with nothing to show.`);
    mapGuardChecked += 1;
    if (!fs.existsSync(tilesDist)) fail(tilesRel, 'the archive is not in dist (add it to assetFiles in scripts/build_dist.mjs).');
    else if (fs.statSync(tilesDist).size !== fs.statSync(tilesSrc).size) fail(tilesRel, 'the copy in dist differs in size from the archive.');
  }

  const projectsDir = path.join(root, 'content/liora-projects');
  const withSite = new Map();
  for (const slug of fs.readdirSync(projectsDir)) {
    const file = path.join(projectsDir, slug, 'project.json');
    if (!fs.existsSync(file)) continue;
    const site = JSON.parse(fs.readFileSync(file, 'utf8')).location?.site;
    if (Array.isArray(site) && site.length === 2) withSite.set(slug, site.map(Number));
  }
  const mapStrings = ['map', 'list', 'view', 'draw-area', 'clear-area', 'area-chip', 'draw-hint', 'zoom-in', 'zoom-out',
    'map-label', 'cluster-many', 'area-count', 'area-count-one', 'prev-project', 'next-project', 'close-card', 'unmapped', 'back-to-filters'];
  for (const locale of ['', ...ENTRY_LOCALES]) {
    const file = path.join(dist, locale, 'developments.html');
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf8');
    mapGuardChecked += 1;
    if (/unpkg\.com|tile\.openstreetmap|cdn\.jsdelivr|cdnjs\.cloudflare/.test(html)) {
      fail(path.relative(root, file), 'the developments page references a third-party map or library host.');
    }
    mapGuardChecked += 1;
    if (!/data-map-js="[^"]*liora-discovery-map\.js(\?v=[a-z0-9]+)?"/.test(html) || !/data-map-css="[^"]*liora-discovery-map\.css(\?v=[a-z0-9]+)?"/.test(html)) {
      fail(path.relative(root, file), 'the developments page does not point at the lazy map script and stylesheet.');
    }
    if (locale) {
      const missing = mapStrings.filter((key) => !new RegExp(`data-i18n-${key}="[^"]+"`).test(html));
      if (missing.length) fail(path.relative(root, file), `map strings missing: ${missing.join(', ')}.`);
    }
    for (const tag of html.matchAll(/<article class="project-card dev-card[^"]*" id="([^"]+)"[^>]*>/g)) {
      const slug = tag[1];
      const lat = /data-lat="([^"]+)"/.exec(tag[0])?.[1];
      const lng = /data-lng="([^"]+)"/.exec(tag[0])?.[1];
      const site = withSite.get(slug);
      mapGuardChecked += 1;
      if (site && (Math.abs(Number(lat) - site[0]) > 0.00001 || Math.abs(Number(lng) - site[1]) > 0.00001)) {
        fail(path.relative(root, file), `${slug}: card coordinates (${lat}, ${lng}) differ from project.json location.site (${site}).`);
      } else if (!site && (lat || lng)) {
        fail(path.relative(root, file), `${slug}: card carries coordinates but project.json has no location.site.`);
      }
    }
  }

  // The count bubbles are a picture of what they hold. The clustering rule is a
  // pure function in its own file (loaded by the map in the browser, run here in
  // node), tested on the real card coordinates at every zoom the map can sit at,
  // with the cards in different orders:
  //   (a) every member lies within the radius of its bubble's centre, measured
  //       here from the members and not taken from the function's own centre;
  //   (b) every mapped card is in exactly one bubble, (c) the counts add up;
  //   (d) the result is the same for every order of the cards;
  //   (e) cards sharing one coordinate are never split.
  // The radius is the one the map uses (CLUSTER_RADIUS in the map script).
  {
    const clusterFile = 'assets/liora/liora-discovery-cluster.js';
    const radius = Number(/var CLUSTER_RADIUS = (\d+(?:\.\d+)?);/.exec(mapJs)?.[1]);
    mapGuardChecked += 1;
    if (!(radius > 0)) fail(mapFile, 'CLUSTER_RADIUS is not a number the audit can read.');
    const sandbox = { module: { exports: {} } };
    vm.runInNewContext(fs.readFileSync(path.join(root, clusterFile), 'utf8'), sandbox, { filename: clusterFile });
    const clusterApi = sandbox.module.exports;
    mapGuardChecked += 1;
    if (typeof clusterApi.cluster !== 'function') fail(clusterFile, 'does not export cluster().');
    mapGuardChecked += 1;
    if (!/liora-discovery-cluster\.js/.test(mapJs) || !/window\.NuevaDiscoveryCluster\.cluster\(/.test(mapJs)) {
      fail(mapFile, 'the map does not load and use the clustering rule in liora-discovery-cluster.js.');
    }
    mapGuardChecked += 1;
    if (!fs.existsSync(path.join(dist, clusterFile))) fail(clusterFile, 'is not copied into dist.');

    // A small deterministic shuffle (mulberry32) so the orders are the same on every run.
    const shuffled = (list, seed) => {
      let state = seed >>> 0;
      const next = () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let r = Math.imul(state ^ (state >>> 15), 1 | state);
        r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
      };
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    };

    for (const locale of ['', ...ENTRY_LOCALES]) {
      const file = path.join(dist, locale, 'developments.html');
      if (!fs.existsSync(file)) continue;
      const rel = path.relative(root, file);
      const cards = [];
      for (const tag of fs.readFileSync(file, 'utf8').matchAll(/<article class="project-card dev-card[^"]*" id="([^"]+)"[^>]*>/g)) {
        const lat = parseFloat(/data-lat="([^"]+)"/.exec(tag[0])?.[1]);
        const lng = parseFloat(/data-lng="([^"]+)"/.exec(tag[0])?.[1]);
        if (Number.isFinite(lat) && Number.isFinite(lng)) cards.push({ id: tag[1], lat, lng });
      }
      mapGuardChecked += 1;
      if (cards.length < 10) { fail(rel, `only ${cards.length} mapped cards found for the clustering check.`); continue; }
      const orders = [cards, cards.slice().reverse(), shuffled(cards, 20260929), shuffled(cards, 1)];
      const sameSpot = new Map();
      for (const card of cards) {
        const key = clusterApi.coordinateKey(card.lat, card.lng);
        sameSpot.set(key, [...(sameSpot.get(key) || []), card.id]);
      }
      for (let zoom = 8; zoom <= 15; zoom += 1) {
        const results = orders.map((order) => clusterApi.cluster(order, zoom, radius).map((group) => group.members.map((index) => order[index].id)));
        const canonical = (groups) => groups.map((ids) => ids.slice().sort().join('|')).sort().join('\n');
        mapGuardChecked += 1;
        const reference = canonical(results[0]);
        if (results.some((groups) => canonical(groups) !== reference)) {
          fail(rel, `zoom ${zoom}: the bubbles depend on the order of the cards.`);
        }
        const groups = results[0];
        const seen = new Map();
        let total = 0;
        for (const ids of groups) {
          total += ids.length;
          ids.forEach((id) => seen.set(id, (seen.get(id) || 0) + 1));
          const points = ids.map((id) => cards.find((card) => card.id === id)).map((card) => clusterApi.project(card.lat, card.lng, zoom));
          const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length;
          const cy = points.reduce((sum, p) => sum + p.y, 0) / points.length;
          const far = Math.max(...points.map((p) => Math.hypot(p.x - cx, p.y - cy)));
          if (far > radius + 1e-6) fail(rel, `zoom ${zoom}: a bubble of ${ids.length} has a member ${far.toFixed(1)} px from its centre (limit ${radius}).`);
        }
        if (total !== cards.length || seen.size !== cards.length || [...seen.values()].some((n) => n !== 1)) {
          fail(rel, `zoom ${zoom}: bubbles hold ${total} cards (${seen.size} distinct) for ${cards.length} mapped cards.`);
        }
        for (const [key, ids] of sameSpot) {
          if (ids.length > 1 && groups.filter((g) => g.includes(ids[0])).some((g) => ids.some((id) => !g.includes(id)))) {
            fail(rel, `zoom ${zoom}: the cards at ${key} (${ids.join(', ')}) are split across bubbles.`);
          }
        }
      }
    }
  }
}

if (warnings.length) {
  console.warn(`Consistency warnings (${warnings.length}):`);
  warnings.forEach((message) => console.warn(`- ${message}`));
}

// A script that works out the visitor's locale from the URL must know all nine.
// The (since retired) viewing-exit fallback on the homepage listed five (es fr de ru ar), so a
// Dutch, Polish, Norwegian or Swedish visitor was sent to the English page; the
// hero search had no locale handling at all and always went to the English
// Developments page. Any regular expression in page scripts that lists several
// locale codes must list every one of them, and a script must not assign a bare
// '<page>.html' to location.href on a page that is built in every language.
{
  const ALL = ['es', 'fr', 'de', 'ru', 'ar', 'nl', 'pl', 'no', 'sv'];
  const scanFiles = [
    ...fs.readdirSync(path.join(root, 'pages')).filter((f) => f.endsWith('.html')).map((f) => `pages/${f}`),
    ...fs.readdirSync(path.join(root, 'assets/liora')).filter((f) => f.endsWith('.js')).map((f) => `assets/liora/${f}`)
  ];
  for (const file of scanFiles) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    for (const m of source.matchAll(/\(((?:es|fr|de|ru|ar|nl|pl|no|sv)(?:\|(?:es|fr|de|ru|ar|nl|pl|no|sv))+)\)/g)) {
      const listed = m[1].split('|');
      const missing = ALL.filter((code) => !listed.includes(code));
      if (listed.length >= 3 && missing.length) {
        fail(file, `a locale pattern (${m[0]}) lists ${listed.length} of the nine locales and misses ${missing.join(', ')}: those visitors would be sent to the English site.`);
      }
    }
    if (file === 'pages/nueva-living-home.html' && /location\.href\s*=\s*'[a-z-]+\.html/.test(source)) {
      fail(file, "location.href is assigned a bare '<page>.html'; on a translated homepage that lands on the English page. Prefix it with the locale from the URL.");
    }
  }
}

// AI discovery: llms.txt, llms-full.txt and the robots groups are what an assistant
// reads first, so they must be there, agree with the site, and never carry a name the
// site withholds. They are generated from the public catalogue, but the check reads the
// finished files: a listed page that does not exist sends an assistant to a 404, and a
// developer's real name in them would publish it in a file the pixel and text guards
// on pages never see.
{
  const dist = path.join(root, 'dist');
  const read = (name) => (fs.existsSync(path.join(dist, name)) ? fs.readFileSync(path.join(dist, name), 'utf8') : null);
  const llms = read('llms.txt');
  const llmsFull = read('llms-full.txt');
  const robots = read('robots.txt');
  const catalogue = JSON.parse(fs.readFileSync(path.join(root, 'assets/liora/data/projects-catalog.json'), 'utf8'));
  if (llms === null) fail('dist/llms.txt', 'missing: assistants look for it at the site root.');
  if (llmsFull === null) fail('dist/llms-full.txt', 'missing: llms.txt links to it.');
  if (robots === null || !/User-agent: GPTBot\nAllow: \//.test(robots) || !/User-agent: ClaudeBot\nAllow: \//.test(robots)) {
    fail('dist/robots.txt', 'must name the assistant crawlers (GPTBot, ClaudeBot, ...) with Allow: /.');
  }
  if (llms !== null && llmsFull !== null) {
    for (const project of catalogue) {
      const link = `https://nuevaliving.com/${project.url}`;
      if (!llms.includes(link)) fail('dist/llms.txt', `${project.slug} is not listed.`);
      if (!llmsFull.includes(link)) fail('dist/llms-full.txt', `${project.slug} is not listed.`);
    }
    for (const [file, text] of [['llms.txt', llms], ['llms-full.txt', llmsFull]]) {
      for (const match of text.matchAll(/\]\((https:\/\/nuevaliving\.com\/[^)\s#?]+)\)/g)) {
        const rel = match[1].replace('https://nuevaliving.com/', '');
        if (!fs.existsSync(path.join(dist, rel))) fail(`dist/${file}`, `links to ${match[1]}, which is not in the build.`);
      }
      if (/\bcrm\b/i.test(text)) fail(`dist/${file}`, 'mentions the CRM.');
    }
    // Like the page guard above, a project's real name is looked for in that
    // project's own entry only: a short real name can be an ordinary word in another
    // project's public name ("Bahia" in "Bahia Serena Residences").
    const chunksOf = (text, link) => {
      const chunks = text.split('\n### ').filter((block) => block.includes(link));
      return chunks.length ? chunks : text.split('\n').filter((line) => line.includes(link));
    };
    for (const entry of fs.readdirSync(path.join(root, 'content/liora-projects'), { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const file = path.join(root, 'content/liora-projects', entry.name, 'project.json');
      if (!fs.existsSync(file)) continue;
      const record = JSON.parse(fs.readFileSync(file, 'utf8'));
      const real = String(record.crm?.realName || '').trim();
      if (!real || realNameIsPublic(record) || !record.output) continue;
      const pattern = new RegExp(`(?<![A-Za-z0-9])${real.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`, 'i');
      const link = `https://nuevaliving.com/${record.output}`;
      for (const [name, text] of [['llms.txt', llms], ['llms-full.txt', llmsFull]]) {
        if (chunksOf(text, link).some((chunk) => pattern.test(chunk))) {
          fail(`dist/${name}`, `${record.slug}: the entry contains "${real}", the real project name.`);
        }
      }
    }
  }
}

// The MCP Registry's domain proof. A missing or reshaped file does not show on any page; it only
// makes the next `mcp-publisher login http` fail with a bare 401. One record per line, as the
// registry reads it, and the same bytes as the source in infra/mcp-registry/.
{
  const proof = path.join(root, 'dist/.well-known/mcp-registry-auth');
  const source = path.join(root, 'infra/mcp-registry/mcp-registry-auth');
  if (!fs.existsSync(proof)) {
    fail('dist/.well-known/mcp-registry-auth', 'missing: the MCP Registry verifies the domain with it.');
  } else {
    const text = fs.readFileSync(proof, 'utf8');
    const lines = text.trim().split('\n');
    if (!lines.length || !lines.every((line) => /^v=MCPv1; k=(ed25519|ecdsap384); p=[A-Za-z0-9+/]+={0,2}$/.test(line.trim()))) {
      fail('dist/.well-known/mcp-registry-auth', 'is not one "v=MCPv1; k=ed25519; p=<base64>" record per line.');
    }
    if (Buffer.byteLength(text) > 4096) fail('dist/.well-known/mcp-registry-auth', 'is over the registry\'s 4096-byte limit.');
    if (!fs.existsSync(source) || fs.readFileSync(source, 'utf8') !== text) {
      fail('dist/.well-known/mcp-registry-auth', 'differs from infra/mcp-registry/mcp-registry-auth.');
    }
  }
}

// Assistants answering in Swedish or Spanish read llms.txt too: every language the site is
// published in has its own list there, with its developments page and its connector page, so they
// can send the reader to a page in the reader's language.
let llmsLocaleChecked = 0;
{
  const llmsFile = path.join(root, 'dist/llms.txt');
  if (fs.existsSync(llmsFile)) {
    const llms = fs.readFileSync(llmsFile, 'utf8');
    const locales = JSON.parse(fs.readFileSync(path.join(root, 'content/i18n/locales.json'), 'utf8')).locales.filter((l) => l.urlPrefix);
    for (const locale of locales) {
      for (const page of ['developments.html', 'ai.html']) {
        llmsLocaleChecked += 1;
        if (!llms.includes(`(https://nuevaliving.com/${locale.urlPrefix}/${page})`)) {
          fail('dist/llms.txt', `does not link ${locale.urlPrefix}/${page}: assistants answering in ${locale.label} would only find the English pages.`);
        }
      }
    }
  }
}

// The deploy-succeeded function carries its own copy of the IndexNow key (functions do not import
// the build's modules). A key that drifts from the served key file makes every ping a 403.
{
  const fn = path.join(root, 'netlify/functions/deploy-succeeded.js');
  const { INDEXNOW_KEY } = await import('./lib/ai_discovery.mjs');
  if (!fs.existsSync(fn) || !fs.readFileSync(fn, 'utf8').includes(`'${INDEXNOW_KEY}'`)) {
    fail('netlify/functions/deploy-succeeded.js', `does not carry the IndexNow key ${INDEXNOW_KEY} from scripts/lib/ai_discovery.mjs.`);
  }
}

// Project pages: the structured data parses, the Product names no brand (Nueva Living does not
// build the homes, and the developer is not public) and carries no areaServed (not a Product
// property; the place is on the listing), the listing says when it was posted, and the fact block
// is on the page. content/listing-dates.json is written by scripts/refresh_listing_dates.mjs.
let listingSchemaChecked = 0;
{
  const datesFile = path.join(root, 'content/listing-dates.json');
  const dates = fs.existsSync(datesFile) ? JSON.parse(fs.readFileSync(datesFile, 'utf8')) : {};
  const locales = JSON.parse(fs.readFileSync(path.join(root, 'content/i18n/locales.json'), 'utf8')).locales;
  for (const entry of fs.readdirSync(path.join(root, 'content/liora-projects'), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const recordFile = path.join(root, 'content/liora-projects', entry.name, 'project.json');
    if (!fs.existsSync(recordFile)) continue;
    const record = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
    if (!record.output || !fs.existsSync(path.join(root, 'dist', record.output))) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dates[record.slug] || ''))) {
      fail('content/listing-dates.json', `${record.slug} has no listing date: run node scripts/refresh_listing_dates.mjs.`);
    }
    for (const locale of locales) {
      const rel = locale.urlPrefix ? `${locale.urlPrefix}/${record.output}` : record.output;
      const file = path.join(root, 'dist', rel);
      if (!fs.existsSync(file)) continue;
      listingSchemaChecked += 1;
      const html = fs.readFileSync(file, 'utf8');
      const nodes = [];
      for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
        try { nodes.push(JSON.parse(match[1])); } catch (error) { fail(`dist/${rel}`, `JSON-LD does not parse: ${error.message}`); }
      }
      const product = nodes.find((node) => node['@type'] === 'Product');
      const listing = nodes.find((node) => node['@type'] === 'RealEstateListing');
      if (!product) fail(`dist/${rel}`, 'has no Product node.');
      if (product && ('brand' in product || 'areaServed' in product)) fail(`dist/${rel}`, 'the Product carries brand or areaServed again.');
      if (!listing) fail(`dist/${rel}`, 'has no RealEstateListing node.');
      if (listing && dates[record.slug] && listing.datePosted !== dates[record.slug]) fail(`dist/${rel}`, `datePosted ${listing.datePosted} is not the listing date ${dates[record.slug]}.`);
      if (listing && listing.dateModified && listing.datePosted && listing.dateModified < listing.datePosted) fail(`dist/${rel}`, `dateModified ${listing.dateModified} is before datePosted ${listing.datePosted}.`);
      if (!html.includes('data-fact-brief')) fail(`dist/${rel}`, 'has no fact block (scripts/lib/fact_brief.mjs).');
    }
  }
}

let cardSizeChecked = 0;

// The size filter on the developments page reads each card's data-sizes, and the assistant
// connector reads the same price-list sizes from its catalogue. Both come from unit_size.mjs; the
// card is checked against the project's own price list so a stale or hand-edited card cannot
// answer a size search with homes the list no longer has, and so the two readers stay one rule.
{
  const file = path.join(dist, 'developments.html');
  if (fs.existsSync(file)) {
    const html = fs.readFileSync(file, 'utf8');
    const cards = new Map();
    for (const match of html.matchAll(/<article class="project-card[^>]*data-project-card[^>]*>|<article class="project-card[^>]*>/g)) {
      const tag = match[0];
      if (!/data-project-card/.test(tag)) continue;
      const title = (/data-title="([^"]*)"/.exec(tag) || [])[1];
      if (title) cards.set(title.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'), (/data-sizes="([^"]*)"/.exec(tag) || [])[1] || '');
    }
    for (const entry of fs.readdirSync(path.join(root, 'content/liora-projects'), { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const source = path.join(root, 'content/liora-projects', entry.name, 'project.json');
      if (!fs.existsSync(source)) continue;
      const record = JSON.parse(fs.readFileSync(source, 'utf8'));
      if (!cards.has(record.name)) continue;
      cardSizeChecked += 1;
      const expected = projectSizes(record).join(' ');
      if (cards.get(record.name) !== expected) {
        fail('dist/developments.html', `${record.slug}: the card's data-sizes "${cards.get(record.name)}" does not match its price list ("${expected}").`);
      }
    }
    if (!cardSizeChecked) fail('dist/developments.html', 'no project card could be matched to its project for the size check.');
  }
}

let mcpEntryChecked = 0;

let chatKnowledgeChecked = 0;

// Soléa, the chat on the site (netlify/functions/nueva-chat.js), answers from site-knowledge.json:
// the published English pages as text, written by build_dist.mjs. The rule is that it says nothing
// the pages do not: every page it holds must be in dist, and any project's real name or developer
// that appears in a page's text there must appear in that page in dist as well. (The names alone
// cannot be banned outright: some are ordinary words -- "Balance", "Origin" -- or part of a place or
// another project's name, and a few developers are named on purpose on other projects' pages.)
{
  const file = path.join(root, 'netlify/functions/data/site-knowledge.json');
  if (!fs.existsSync(file)) {
    fail('netlify/functions/data/site-knowledge.json', 'is missing; build_dist writes it and the chat bundles it.');
  } else {
    const knowledge = JSON.parse(fs.readFileSync(file, 'utf8'));
    const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const terms = [];
    for (const entry of fs.readdirSync(path.join(root, 'content/liora-projects'), { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const source = path.join(root, 'content/liora-projects', entry.name, 'project.json');
      if (!fs.existsSync(source)) continue;
      const record = JSON.parse(fs.readFileSync(source, 'utf8'));
      const real = String(record.crm?.realName || '').trim();
      if (real && !realNameIsPublic(record)) terms.push(real);
      const developer = String(record.crm?.realDeveloper || '').trim();
      if (developer) terms.push(developer);
    }
    const patterns = [...new Set(terms)].map((term) => [term, new RegExp(`(?<![A-Za-z0-9])${escape(term)}(?![A-Za-z0-9])`, 'i')]);
    const decode = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
      .replace(/&([a-z]+);/gi, (w, n) => ({ amp: '&', nbsp: ' ', iacute: 'í', aacute: 'á', eacute: 'é', oacute: 'ó', uacute: 'ú', ntilde: 'ñ' }[n] ?? w));
    for (const page of knowledge.pages || []) {
      chatKnowledgeChecked += 1;
      const published = path.join(root, 'dist', `${page.id}.html`);
      if (!fs.existsSync(published)) {
        fail('netlify/functions/data/site-knowledge.json', `holds page "${page.id}", which is not in dist.`);
        continue;
      }
      const pageText = decode(fs.readFileSync(published, 'utf8'));
      for (const [term, pattern] of patterns) {
        if (pattern.test(page.text) && !pattern.test(pageText)) {
          fail('netlify/functions/data/site-knowledge.json', `${page.id}: contains "${term}", a real project name or developer that the published page does not.`);
        }
      }
    }
  }
}

// The assistant connector (netlify/functions/nueva-mcp.js) answers Claude and ChatGPT from
// mcp-catalog.json, so every entry is as public as a page. Each entry is checked for its own
// project's real name, as the pages are, and for its developer unless the project's own English
// page already prints that name (a few projects name their developer on purpose). The file must
// carry no crm block at all.
{
  const file = path.join(root, 'netlify/functions/data/mcp-catalog.json');
  if (!fs.existsSync(file)) {
    fail('netlify/functions/data/mcp-catalog.json', 'is missing; build_property_pages writes it and the connector bundles it.');
  } else {
    const raw = fs.readFileSync(file, 'utf8');
    const catalogue = JSON.parse(raw);
    if (/"crm"\s*:/.test(raw)) fail('netlify/functions/data/mcp-catalog.json', 'contains a crm block.');
    const bySlug = new Map((catalogue.projects || []).map((entry) => [entry.slug, JSON.stringify(entry)]));
    const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    for (const entry of fs.readdirSync(path.join(root, 'content/liora-projects'), { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const source = path.join(root, 'content/liora-projects', entry.name, 'project.json');
      if (!fs.existsSync(source)) continue;
      const record = JSON.parse(fs.readFileSync(source, 'utf8'));
      const text = bySlug.get(record.slug);
      if (!text) continue;
      mcpEntryChecked += 1;
      const real = String(record.crm?.realName || '').trim();
      if (real && !realNameIsPublic(record)
        && new RegExp(`(?<![A-Za-z0-9])${escape(real)}(?![A-Za-z0-9])`, 'i').test(text)) {
        fail('netlify/functions/data/mcp-catalog.json', `${record.slug}: the entry contains "${real}", the real project name.`);
      }
      const developer = String(record.crm?.realDeveloper || '').trim();
      if (developer) {
        const pattern = new RegExp(`(?<![A-Za-z0-9])${escape(developer)}(?![A-Za-z0-9])`, 'i');
        const page = path.join(root, 'dist', record.output || '');
        const onPage = record.output && fs.existsSync(page) && pattern.test(fs.readFileSync(page, 'utf8'));
        if (!onPage && pattern.test(text)) {
          fail('netlify/functions/data/mcp-catalog.json', `${record.slug}: the entry contains "${developer}", the developer.`);
        }
      }
    }
  }
}

// The card gallery measures its slide width once and caches it. In the map view the
// same card moves into a narrower rail without the window resizing, and the cached
// width put the arrows and ticks at the wrong slide: photos five and six could not
// be reached. The cache must be dropped when the track itself changes size.
{
  const source = fs.readFileSync(path.join(root, 'assets/liora/liora-card-gallery.js'), 'utf8');
  if (!/new ResizeObserver\([\s\S]*?cachedSlideWidth = 0[\s\S]*?\)\.observe\(track\)/.test(source)) {
    fail('assets/liora/liora-card-gallery.js', 'the cached slide width is not invalidated when the track resizes (ResizeObserver on the track).');
  }
}

// Every area with a guide is a location the homepage search can pick. The homepage's list is
// hand-written in pages/nueva-living-home.html, so a new area page (Torremolinos, November 2026) went
// live, sat in the developments filter and the Areas menu, and was missing from the homepage search
// for a week. This reads the authority, nueva-areas.json, rather than a list of its own.
let heroAreaChecked = 0;
{
  const areaSlugs = JSON.parse(fs.readFileSync(path.join(root, 'content', 'nueva-areas.json'), 'utf8')).map((a) => a.slug);
  for (const file of ['nueva-living-home.html', ...['es', 'fr', 'de', 'ru', 'ar', 'nl', 'pl', 'sv', 'no'].map((l) => `${l}/index.html`)]) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) continue;
    const html = fs.readFileSync(full, 'utf8');
    const select = html.match(/<select name="area" data-hero-field="area">([\s\S]*?)<\/select>/);
    if (!select) { fail(file, 'homepage search has no location list'); continue; }
    const values = [...select[1].matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]).filter(Boolean);
    for (const slug of areaSlugs) {
      heroAreaChecked++;
      if (!values.includes(slug)) fail(file, `homepage search cannot pick the area "${slug}", which has its own guide`);
    }
  }
}
// The number of areas we cover is written as a figure on the homepage and the about page. It said 7
// for weeks after Benalmádena and Torremolinos got their guides; it now has to equal the guide count.
{
  const areaCount = JSON.parse(fs.readFileSync(path.join(root, 'content', 'nueva-areas.json'), 'utf8')).length;
  const figures = [
    ['nueva-living-home.html', /<span class="home-credibility-value">(\d+)<\/span>\s*<span class="home-credibility-label">Costa del Sol Areas</],
    ['about.html', /<div class="card-number">(\d+)<\/div><h3>Areas We Cover</]
  ];
  for (const [file, re] of figures) {
    const html = fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8') : '';
    const m = html.match(re);
    heroAreaChecked++;
    if (!m) fail(file, 'the number of areas we cover is missing');
    else if (Number(m[1]) !== areaCount) fail(file, `says we cover ${m[1]} areas; nueva-areas.json has ${areaCount}`);
  }
}

// A unit plan that is a PDF shows in the availability table as a picture only when page one has been
// rendered to a sibling -thumb.jpg (property_v2.mjs); without it the row reads a bare "Plan" link.
// Seven projects imported after the August render pass shipped that way, unnoticed, until the owner
// compared Vista Alta with the rest (1 December 2026). Render with PyMuPDF, page one, 900 px, q82.
let planThumbChecked = 0;
{
  const projectsDir = path.join(root, 'content/liora-projects');
  for (const slug of fs.readdirSync(projectsDir)) {
    const file = path.join(projectsDir, slug, 'project.json');
    if (!fs.existsSync(file)) continue;
    const units = JSON.parse(fs.readFileSync(file, 'utf8')).availability?.units || [];
    for (const u of units) {
      const plans = [u.floorplan, ...(u.floorplans || []).map((f) => (typeof f === 'string' ? f : f?.src))];
      for (const plan of new Set(plans.filter((p) => /\.pdf$/i.test(p || '') && fs.existsSync(path.join(root, p))))) {
        planThumbChecked++;
        if (!fs.existsSync(path.join(root, plan.replace(/\.pdf$/i, '-thumb.jpg')))) {
          fail(`content/liora-projects/${slug}/project.json`, `unit plan ${plan} has no -thumb.jpg, so its row shows a bare "Plan" link instead of the plan`);
        }
      }
    }
  }
}

if (failures.length) {
  console.error(`Consistency audit failed (${failures.length}):`);
  failures.forEach((message) => console.error(`- ${message}`));
  process.exitCode = 1;
} else {
  console.log(`Consistency audit passed: ${htmlFiles.length} HTML pages checked, `
    + `${heroTitlesChecked} hero titles measured against their font-size cap, `
    + `${leadFormsChecked} CRM lead forms checked for a honeypot, `
    + `${schemaRefsChecked} schema @id references resolved, `
    + `${guidesChecked} guides checked for a named author, ${pricesPageChecked} prices-page rows checked against the developments cards, `
    + `${a11yPagesChecked} pages checked for skip link and labelled controls, `
    + `${internalLinksScanned} internal query-string links scanned, `
    + `${localeTitlesChecked} titles measured in every locale, `
    + `${selfUrlsChecked} canonical URLs checked for host and scheme, `
    + `${navLabelsChecked} nav and footer labels checked for one name per destination, `
    + `${reachabilityChecked} submitted pages checked for reachability from the homepage, `
    + `locale attribute text checked for untranslated values, `
    + `${breadcrumbOffsetsChecked} breadcrumb offsets checked against the header height, `
    + `${drawerRowHeights} drawer row heights checked for one target size, `
    + `${translationEntriesChecked} translation entries checked for all nine locales, `
    + `${survivingFindStrings === 0 ? 'no' : survivingFindStrings} English source string(s) left unreplaced in translated pages, `
    + `${breadcrumbTrailsChecked} breadcrumb trails checked for a repeated crumb, `
    + `${placeSpellingsChecked} place names checked for one spelling, `
    + `${redirectRulesChecked} redirect rules checked for shadowing and duplication, `
    + `${sitemapPagesChecked} indexable pages matched against the sitemap, `
    + `${uniqueMetaChecked} titles and descriptions checked for uniqueness within a language, `
    + `${descriptionRatiosChecked} translated descriptions measured against their English source, `
    + `${ogLocalesChecked} og:locale values checked for the language_TERRITORY form, `
    + `${entityPagesChecked} locale pages checked for a translated organisation schema, `
    + `${revealPagesChecked} pages checked for the script that unhides their scroll-revealed content, `
    + `${translationConflictsChecked} English strings checked for exactly one translation each, `
    + `${sharedFragmentsChecked} guides compared against their nine locale builds for untranslated text, `
    + `${mapGuardChecked} map-view facts checked against their authority, `
    + `${registerPagesChecked} pages checked for one form of address per language, `
    + `${spanishRegisterChecked} Spanish overlay strings and pages checked for usted, never tu, `
    + `${faqSchemaChecked} visible FAQs matched against their structured data, `
    + `${areaNamesChecked} locale area pages checked for one spelling of the area name, `
    + `${segmentLinkChecked} area-to-segment links checked in both directions, `
    + `${entityIdChecked} indexable pages checked for one consistent organisation entity, `
    + `${h1VisibilityChecked} classes inside h1 elements checked for display: none, `
    + `${titleLeadChecked} titles checked for leading with the query rather than the brand, `
    + `${stickyOffsetChecked} sticky rules checked for a derived header offset, `
    + `${leadSpamChecked} spam-rule sample set checked against real names, `
    + `${overlayCaseChecked} overlay words checked for one capitalisation each, ${floorSegmentCaseChecked} floor label segments checked for phrase-position case, ${overlayFloorChecked} overlay floor labels checked against FLOOR_PARTS, ${overlayMediaChecked} overlay media lists checked for their images, ${kickerChecked} heading kickers checked for translation, ${englishLeakChecked} localised pages checked for untranslated body copy, ${layoutReadChecked} scripts checked for top-level layout reads, ${blockingCssChecked} pages checked for render-blocking third-party CSS, ${contrastChecked} text/ground colour pairs checked for contrast, ${deliveryDateChecked} translated facts checked against the English date, ${unitCellChecked} availability tables checked for English price and size cells, ${realNameChecked} project pages checked for the developer's own name, ${quarterLabelChecked} delivery labels checked for one quarter form per language, ${consentLayerChecked} fixed layers checked against the consent banner, ${cardPriceChecked} card price labels checked against their amount, ${priceRangeChecked} price filters checked against the cards they filter, ${fragmentLinkChecked} based pages checked for bare fragment links, ${runtimeStringChecked} runtime strings checked for every locale, ${cardFilterChecked} cards checked against the filter vocabulary, ${filterPillChecked} filter buttons checked for at least one card, ${sizeLabelChecked} unit size labels checked for one word per project, ${localePriceChecked} translated pages checked for English price formatting, ${overlayPriceChecked} overlay prices checked for one spelling per language, ${consentChecked} tagged pages checked for consent defaults ahead of the loader, ${landmarkCoordsChecked} landmark coordinates checked against the Costa del Sol, ${areaProjectsChecked} projects checked against their own area page, ${badgeSpellingChecked} card chrome strings checked for one spelling each, ${areaPlaceNamesChecked} area-guide strings checked for Spanish accents, ${areaHeroChecked} area guides checked for their own licensed hero photograph, ${inlineContrastChecked} inline text colours checked against the homepage grounds, ${hiddenRuleChecked} stylesheets checked for a hidden attribute that hides, ${areaRuleCopyChecked} builders checked for their own copy of the area rules, ${crmAreaChecked} projects checked for one area on the page and in the CRM, ${distanceRowsChecked} translated distance tables checked against their English figures, ${overlayStructuralChecked} structural fields checked for surviving localization, ${unitRatioChecked} card unit ratios checked against their own total, ${dropdownDecorationChecked} nav dropdown decoration cancels checked, ${areaDisplayNameChecked} project areas checked for a display name, ${scriptMixChecked} translated strings checked for one alphabet, ${indexFactsChecked} index facts checked against the project list, ${shareImageChecked} link previews checked for their own project's image, ${ownPreviewChecked} link previews checked for a picture of their own under 300 KB, ${metricLabelChecked} overlay metric labels checked for one word per language, ${factAgreementChecked} facts checked for agreeing with themselves inside their own project, ${footerShapeChecked} footers checked against the one shared shape, ${imageReviewChecked} project images checked against the review manifest, ${tagDelimiterChecked} pages checked for a closing tag missing its angle bracket, ${amenityCatalogueChecked} project amenities checked against the catalogue, ${pairShapeChecked} paired fields checked for a string where a pair belongs, ${amenityNoteChecked} amenity descriptions checked for all ten languages, ${addressFormChecked} table translations checked for one form of address per language, ${amenityOverlapChecked} project amenities checked for naming one thing twice, ${inlineScriptChecked} inline scripts checked for parsing, ${profileFactsChecked} organisation nodes checked against the business profile's own facts, ${areaMeasureChecked} built-area labels checked against the usable-area word, ${overlayShapeChecked} overlay arrays checked against their English length, ${diacriticChecked} translated values checked for words missing their accent, ${offPlanTermChecked} off-plan sentences checked against the construction word, ${scriptSkeletonChecked} inline scripts checked for code rewritten by a translation, ${leadFieldChecked} lead fields checked for surviving the forwarder, ${eventNameChecked} mapped conversions checked against their emission site, ${conversionFlagChecked} conversion flags checked for double-counting one action, ${discoveryStatusChecked} project statuses checked for a string-table entry, ${bannedTermChecked} project overlays checked against the settled terminology, ${runtimeLabelChecked} script-written labels checked against the English build, ${walkthroughChecked} walkthrough rooms checked against their plan, gallery and translations, ${mcpEntryChecked} connector entries checked for the real name and developer, ${cardSizeChecked} card size lists checked against their price list, ${chatKnowledgeChecked} chat pages checked for saying nothing their published page does not, ${heroAreaChecked} area guides checked for a place in the homepage search and the area count, ${planThumbChecked} PDF unit plans checked for a picture of their own, ${llmsLocaleChecked} locale pages checked for a link in llms.txt, ${listingSchemaChecked} project pages checked for their listing schema and fact block.`);
}

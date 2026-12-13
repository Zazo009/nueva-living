import { buildLlms, robotsTxt, INDEXNOW_KEY } from './lib/ai_discovery.mjs';
import { prepareIndexNow } from './lib/indexnow_changes.mjs';
import { realEstateAgentSchema, organizationSchema, personSchemas, webSiteSchema, FOUNDERS, organizationId, personId, founderRefs } from './lib/brand.mjs';
import { projectAreaRule, SEGMENT_ALSO_AREAS } from './lib/project_area.mjs';
import { VILLA_SEGMENT_AREAS, matchVillaProjects, villaFigures } from './lib/villa_segments.mjs';
import { loadPublishedProjects, developmentsFacts, fillDevelopmentsFacts } from './lib/developments_facts.mjs';
import { buildSiteKnowledge } from './lib/site_knowledge.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { LOCALES, DEFAULT_LOCALE, localizedPath, t, clampDescription,
  renderAreasMenu, renderGuidesMenu, qualifyFragmentLinks } from './lib/i18n.mjs';
import { MONTH_NAMES, localizeMonthDate } from './lib/dates.mjs';

// writeHtml() below is called once per output file across the whole site
// (English root files, and every es/fr/de/ru/ar/*.html locale variant) --
// this recovers the locale from that file's own path so the injections
// downstream (specifically the newsletter block) render translated,
// instead of always baking in English regardless of which locale's page
// they land on.
function localeFromPublicName(publicName) {
  const prefix = publicName.split('/')[0];
  const match = LOCALES.find((meta) => meta.urlPrefix && meta.urlPrefix === prefix);
  return match ? match.code : DEFAULT_LOCALE;
}

const root = process.cwd();
const dist = path.join(root, 'dist');
const projectsDir = path.join(root, 'content/liora-projects');
const areas = JSON.parse(fs.readFileSync(path.join(root, 'content/nueva-areas.json'), 'utf8'));
const fontCss = fs.readFileSync(path.join(root, 'assets/fonts/google/liora-fonts.css'), 'utf8');
function contentVersion(relativePath) {
  return createHash('sha256')
    .update(fs.readFileSync(path.join(root, relativePath)))
    .digest('hex')
    .slice(0, 12);
}

const conversionScriptPath = 'assets/liora/liora-conversion.js';
const discoveryScriptPath = 'assets/liora/liora-discovery.js';
const cardGalleryScriptPath = 'assets/liora/liora-card-gallery.js';
const discoveryMapScriptPath = 'assets/liora/liora-discovery-map.js';
const discoveryMapStylesheetPath = 'assets/liora/liora-discovery-map.css';
const trackingScriptPath = 'assets/liora/nueva-tracking.js';
const shortlistScriptPath = 'assets/liora/nueva-shortlist.js';
const shortlistStylesheetPath = 'assets/liora/nueva-shortlist.css';
const selectScriptPath = 'assets/liora/nueva-select.js';
const compareScriptPath = 'assets/liora/liora-compare.js';
const compareStylesheetPath = 'assets/liora/liora-compare.css';
const navInteractionsStylesheetPath = 'assets/liora/nueva-nav-interactions.css';
const newsletterStylesheetPath = 'assets/liora/nueva-newsletter.css';
const systemStylesheetPath = 'assets/liora/nueva-system.css';
const pagesStylesheetPath = 'assets/liora/liora-pages.css';
const propertyStylesheetPath = 'assets/liora/liora-property.css';
const conversionScriptVersion = contentVersion(conversionScriptPath);
const discoveryScriptVersion = contentVersion(discoveryScriptPath);
const cardGalleryScriptVersion = contentVersion(cardGalleryScriptPath);
const discoveryClusterScriptPath = 'assets/liora/liora-discovery-cluster.js';
// The map script loads the clustering rule with its own ?v= (see CLUSTER_URL
// in liora-discovery-map.js), so the map's version must change when either file does.
const discoveryMapScriptVersion = createHash('sha256')
  .update(fs.readFileSync(path.join(root, discoveryMapScriptPath)))
  .update(fs.readFileSync(path.join(root, discoveryClusterScriptPath)))
  .digest('hex')
  .slice(0, 12);
const discoveryMapStylesheetVersion = contentVersion(discoveryMapStylesheetPath);
const trackingScriptVersion = contentVersion(trackingScriptPath);
const shortlistScriptVersion = contentVersion(shortlistScriptPath);
const shortlistStylesheetVersion = contentVersion(shortlistStylesheetPath);
const selectScriptVersion = contentVersion(selectScriptPath);
// Soléa, the chat (assets/liora/nueva-solea.js). The script loads the 3D avatar and its model only
// when the chat is opened, from fixed paths under /assets/ (cached for a year), so it carries their
// version: a new model or runtime gets a new URL.
const soleaScriptPath = 'assets/liora/nueva-solea.js';
const soleaScriptVersion = contentVersion(soleaScriptPath);
const soleaAvatarVersion = createHash('sha256')
  .update(fs.readFileSync(path.join(root, 'assets/liora/solea/sol-avatar.js')))
  .update(fs.readFileSync(path.join(root, 'assets/liora/solea/sol-nueva-living.glb')))
  .digest('hex')
  .slice(0, 12);

// What the chat may say about anything other than a project: the published English pages as text
// (scripts/lib/site_knowledge.mjs). Written here because every page is final by now; the function
// bundle picks it up from netlify/functions/data, and the audit reads it for real names.
{
  const knowledgeFile = path.join(root, 'netlify/functions/data/site-knowledge.json');
  const knowledge = `${JSON.stringify(buildSiteKnowledge(root), null, 1)}\n`;
  if (!fs.existsSync(knowledgeFile) || fs.readFileSync(knowledgeFile, 'utf8') !== knowledge) fs.writeFileSync(knowledgeFile, knowledge);
}
const compareScriptVersion = contentVersion(compareScriptPath);
const compareStylesheetVersion = contentVersion(compareStylesheetPath);
const navInteractionsStylesheetVersion = contentVersion(navInteractionsStylesheetPath);
const newsletterStylesheetVersion = contentVersion(newsletterStylesheetPath);
const systemStylesheetVersion = contentVersion(systemStylesheetPath);
const pagesStylesheetVersion = contentVersion(pagesStylesheetPath);
const propertyStylesheetVersion = contentVersion(propertyStylesheetPath);

const baseHtmlFiles = [
  '404.html',
  'about.html',
  'contact.html',
  'advisory.html',
  'guide-how-buying-works.html',
  'guide-off-plan-vs-resale.html',
  'guide-agency-developer-or-buyers-agent.html',
  'guide-purchase-costs-andalucia.html',
  'guide-bank-guarantee-off-plan-spain.html',
  'guide-off-plan-payment-schedules.html',
  'guide-mortgage-habeno.html',
  'guide-new-build-warranties-snagging.html',
  'guide-buying-from-abroad-spain.html',
  'guide-buying-from-netherlands.html',
  'guide-buying-from-sweden.html',
  'guide-buying-from-norway.html',
  'guide-new-build-prices-costa-del-sol.html',
  'why-nueva.html',
  'areas.html',
  ...areas.map((area) => area.output),
  'compare.html',
  'cookie-policy.html',
  'developments.html',
  'guides.html',
  'legal-notice.html',
  'new-build-apartments-penthouses-marbella.html',
  'new-build-apartments-penthouses-mijas-fuengirola.html',
  'new-build-homes-new-golden-mile.html',
  'new-build-homes-elviria-marbella.html',
  'new-build-homes-san-pedro-guadalmina.html',
  'new-build-apartments-penthouses-estepona.html',
  'new-build-apartments-penthouses-nueva-andalucia.html',
  'new-build-villas-estepona.html',
  'new-build-villas-marbella.html',
  'new-build-villas-costa-del-sol.html',
  'privacy-policy.html',
  'referrals.html',
  'ai.html',
  'thank-you.html',
];

const siteUrl = 'https://nuevaliving.com';
const socialImage = `${siteUrl}/assets/liora/viewing/scene-08.jpg`;
const fontPreloadBlock = [
  '  <link rel="preload" href="assets/fonts/google/8vIJ7ww63mVu7gt79mT7PkRXMw.woff2" as="font" type="font/woff2" crossorigin>',
  '  <link rel="preload" href="assets/fonts/google/JTUSjIg1_i6t8kCHKm459WlhyyTh89Y.woff2" as="font" type="font/woff2" crossorigin>'
].join('\n');
// Live availability counts for the three type/facet pages, mirroring
// matchProjects()/computeStats() in build_segment_pages.mjs. The audit asks
// for the count in the title, but a hardcoded number goes stale on the first
// sale -- and the same number has to drive the title here and the H1 there,
// or the page contradicts itself. Shown only at 10 or above, per the audit:
// a title advertising two apartments reads as an empty shop.
const SEGMENT_COUNT_MIN = 10;
function segmentAvailable(area, types) {
  return projectPages
    .filter((p) => (p.discovery?.area === area || (SEGMENT_ALSO_AREAS[area] || []).includes(p.discovery?.area))
      && (p.crm?.propertyTypes || []).some((t) => types.includes(t)))
    .reduce((sum, p) => sum + (p.crm?.availableUnits || 0), 0);
}
// A cluster page names its projects outright instead of filtering on an area,
// because the sub-area it targets has no discovery.area of its own. Its count
// has to come from the same list build_segment_pages.mjs renders, or the title
// here and the H1 there disagree.
function clusterAvailable(slugs) {
  return slugs
    .map((slug) => projectPages.find((p) => p.slug === slug))
    .reduce((sum, p) => sum + (p?.crm?.availableUnits || 0), 0);
}
// A villa page counts the available units of its villa-only developments, the
// same figure villaFigures() gives build_segment_pages for the H1.
function villaAvailable(output) {
  return villaFigures(matchVillaProjects(projectPages.filter((p) => !p.archived), VILLA_SEGMENT_AREAS[output])).availableTotal || 0;
}
function segmentTitle(template, area, types = ['apartment', 'penthouse']) {
  const n = typeof area === 'string' && area in VILLA_SEGMENT_AREAS
    ? villaAvailable(area)
    : Array.isArray(area) ? clusterAvailable(area) : segmentAvailable(area, types);
  // Same as resolveCount() in build_segment_pages: below the threshold the
  // number goes, and a parenthetical that carried it goes with it.
  return n >= SEGMENT_COUNT_MIN
    ? template.replace('{count}', String(n))
    : template.replace(/\s*\([^()]{0,60}\{count\}[^()]{0,40}\)/g, '').replace(/\{count\}\s*/, '');
}

const basePageMeta = {
  'index.html': {
    // The query leads, the brand follows. Every other page type on the site
    // already does this; the homepage was the one exception, and it spent its
    // most valuable characters on the brand -- which appears in the title
    // regardless on a brand query, and buys nothing on a category one.
    title: 'Costa del Sol New Developments & Off-Plan Homes | Nueva Living',
    description: 'New-build real estate agency and buyer\'s agent for off-plan homes in Marbella, Estepona, Benahavis and Nueva Andalucia, with real prices and delivery dates.',
    path: '/',
    type: 'website',
    schema: [
      // organizationSchema() returns this same node, so declaring both here
      // put two copies of #organization on the homepage.
      realEstateAgentSchema(siteUrl, {
        areaServed: ['Marbella', 'Estepona', 'Benahavis', 'Costa del Sol'],
        knowsAbout: ['New developments', 'Off-plan property', 'New-build real estate agency', 'Buyer\'s agent services', 'Luxury real estate advisory']
      }),
      webSiteSchema(siteUrl),
      // The nine locale homepages carry a WebPage node from pageSchema(); the
      // English one is assembled here instead and never had one, so the most
      // visited page on the site had no page-level identity and no date. This
      // is the same shape pageSchema() emits, and stampPageModified() writes
      // the content date into it like every other page.
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Costa del Sol New Developments & Off-Plan Homes | Nueva Living',
        description: 'New-build real estate agency and buyer\'s agent for off-plan homes in Marbella, Estepona, Benahavis and Nueva Andalucia, with real prices and delivery dates.',
        url: `${siteUrl}/`,
        inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', name: 'Nueva Living', url: siteUrl },
        publisher: { '@id': organizationId(siteUrl) }
      }
    ]
  },
  'developments.html': {
    title: 'New Developments for Sale on the Costa del Sol | Nueva Living',
    description: 'Browse {count} new developments for sale, new-build and off-plan, from Marbella to Benalmadena. Prices from €{minPrice}, delivery dates and live availability.',
    path: '/developments.html',
    // The organisation node used to be hand-written into developments.html
    // itself -- a third copy of the identity, and the one that disagreed with
    // the others about @type and about the trailing slash on url. It comes
    // from the single source now, like every other page's.
    schema: organizationSchema(siteUrl),
    type: 'website'
    // No `schema` here: developments.html already carries its own inline
    // CollectionPage JSON-LD, and seoBlock() does not strip existing
    // <script type="application/ld+json"> tags, so adding one here would
    // duplicate it in the built output.
  },
  'guide-purchase-costs-andalucia.html': {
    title: 'Buying a New-Build in Andalucia: Taxes and Costs (2026)',
    description: 'New-build in Andalucia in 2026: IVA at 10%, AJD at 1.2%, plus notary, land registry and legal fees, and the reduced stamp-duty rates that can apply.',
    path: '/guide-purchase-costs-andalucia.html',
    type: 'article'
  },
  'guide-bank-guarantee-off-plan-spain.html': {
    title: 'Buying Off-Plan in Spain: Deposit Risks and Bank Guarantees',
    description: 'The risks of paying a deposit off-plan in Spain: the segregated account, the aval or seguro de caucion, and why cover starts at the building licence.',
    path: '/guide-bank-guarantee-off-plan-spain.html',
    type: 'article'
  },
  'guide-mortgage-habeno.html': {
    title: 'Mortgages for Costa del Sol New-Builds with Habeno (2026)',
    description: 'Nueva Living partners with Habeno, a mortgage broker for international buyers in Spain: how the process runs and what to settle before you apply.',
    path: '/guide-mortgage-habeno.html',
    type: 'article'
  },
  'guide-off-plan-payment-schedules.html': {
    title: 'Off-Plan Payment Plans on the Costa del Sol: Real Schedules',
    description: 'Real staged payment schedules from Costa del Sol developers: reservation fees, the 30% contract stage, construction milestones and the balance at deed.',
    path: '/guide-off-plan-payment-schedules.html',
    type: 'article'
  },
  'guide-new-build-warranties-snagging.html': {
    title: 'New-Build Warranties and Snagging in Spain (2026)',
    description: 'The ten, three and one-year guarantees on a Spanish new-build: who is liable under each, which one is insured by law, and when the clock starts.',
    path: '/guide-new-build-warranties-snagging.html',
    type: 'article'
  },
  'guide-new-build-prices-costa-del-sol.html': {
    title: 'New-Build Prices by Area on the Costa del Sol (2026 Data)',
    description: 'What new-build homes cost on the Costa del Sol, area by area: current projects, lowest, median and highest from price, home types and delivery years, read from our project files.',
    path: '/guide-new-build-prices-costa-del-sol.html',
    type: 'article'
  },
  'guide-buying-from-norway.html': {
    title: 'Buying a Spanish New-Build from Norway (2026)',
    description: 'Buying a Costa del Sol new-build from Norway: where the NIE is applied for, what a representative needs, and which tax questions to take to a Norwegian adviser.',
    path: '/guide-buying-from-norway.html',
    type: 'article'
  },
  'guide-buying-from-sweden.html': {
    title: 'Buying a Spanish New-Build from Sweden (2026)',
    description: 'Buying a Costa del Sol new-build from Sweden: where the NIE is applied for, what a representative needs, and which tax questions to take to a Swedish adviser.',
    path: '/guide-buying-from-sweden.html',
    type: 'article'
  },
  'guide-buying-from-netherlands.html': {
    title: 'Buying a Spanish New-Build from the Netherlands (2026)',
    description: 'Buying a Costa del Sol new-build from the Netherlands: where the NIE is applied for, what a representative needs, and which tax questions to take to a Dutch adviser.',
    path: '/guide-buying-from-netherlands.html',
    type: 'article'
  },
  'guide-buying-from-abroad-spain.html': {
    title: 'Buying Spanish Property from Abroad: NIE, Power of Attorney',
    description: 'Buying Spanish property from abroad: when the NIE is required, what a power of attorney covers, proof of funds and how the money reaches the developer.',
    path: '/guide-buying-from-abroad-spain.html',
    type: 'article'
  },
  'guides.html': {
    title: 'Buying a New-Build in Spain: Costa del Sol Guides 2026',
    description: 'How buying a new-build on the Costa del Sol actually works: the seven steps, off-plan vs resale, purchase costs in Andalucia and non-resident mortgages.',
    path: '/guides.html',
    type: 'website'
  },
  'new-build-homes-elviria-marbella.html': {
    title: 'New Developments in Elviria, Marbella: {count} Homes for Sale',
    description: 'New developments for sale in Elviria, Marbella East: new-build and off-plan apartments, townhouses and villas with real availability and delivery dates.',
    path: '/new-build-homes-elviria-marbella.html',
    type: 'website'
  },
  'new-build-homes-san-pedro-guadalmina.html': {
    title: 'New Developments in San Pedro & Guadalmina: {count} Homes for Sale',
    description: 'New developments for sale in San Pedro Alcantara and Guadalmina, western Marbella: new-build apartments, penthouses and villas with real availability.',
    path: '/new-build-homes-san-pedro-guadalmina.html',
    type: 'website'
  },
  'new-build-homes-new-golden-mile.html': {
    title: 'New Developments on the New Golden Mile: {count} Homes for Sale',
    description: 'New developments for sale on the New Golden Mile between Estepona and Puerto Banús: new-build apartments, penthouses and villas with delivery dates.',
    path: '/new-build-homes-new-golden-mile.html',
    type: 'website'
  },
  'new-build-apartments-penthouses-mijas-fuengirola.html': {
    title: 'New Developments in Mijas & Fuengirola: {count} Apartments',
    description: 'New developments for sale in Mijas, Fuengirola and Benalmadena: new-build and off-plan apartments and penthouses with floorplans and delivery dates.',
    path: '/new-build-apartments-penthouses-mijas-fuengirola.html',
    type: 'website'
  },
  'new-build-apartments-penthouses-marbella.html': {
    title: 'New Developments in Marbella: {count} Apartments & Penthouses',
    description: 'New developments for sale in Marbella: new-build and off-plan apartments and penthouses with real availability, floorplans and delivery dates.',
    path: '/new-build-apartments-penthouses-marbella.html',
    type: 'website'
    // No `schema` here either: build_segment_pages.mjs already writes the
    // full CollectionPage/ItemList/BreadcrumbList/FAQPage JSON-LD inline.
  },
  'new-build-apartments-penthouses-estepona.html': {
    title: 'New Developments in Estepona: {count} Apartments & Penthouses',
    description: 'New developments for sale in Estepona, from the New Golden Mile to the town centre: new-build and off-plan apartments and penthouses with floorplans.',
    path: '/new-build-apartments-penthouses-estepona.html',
    type: 'website'
  },
  'new-build-apartments-penthouses-nueva-andalucia.html': {
    title: 'New Developments in Nueva Andalucia: {count} Apartments',
    description: 'New developments for sale in Nueva Andalucia, minutes from Puerto Banús: new-build and off-plan apartments and penthouses with floorplans.',
    path: '/new-build-apartments-penthouses-nueva-andalucia.html',
    type: 'website'
  },
  'new-build-villas-estepona.html': {
    title: 'New-Build Villas for Sale in Estepona ({count} Available)',
    description: 'New-build villas for sale in Estepona: detached and semi-detached, with private plots and pools, from El Campanario to Atalaya, with delivery dates.',
    path: '/new-build-villas-estepona.html',
    type: 'website'
  },
  'new-build-villas-marbella.html': {
    title: 'New-Build Villas for Sale in Marbella ({count} Available)',
    description: 'New-build villas for sale in Marbella: Nueva Andalucía, Cortijo Blanco and Elviria, with plot sizes, prices and delivery dates for each development.',
    path: '/new-build-villas-marbella.html',
    type: 'website'
  },
  'new-build-villas-costa-del-sol.html': {
    title: 'New-Build Villas on the Costa del Sol ({count} Available)',
    description: 'New-build villas for sale on the Costa del Sol: detached and semi-detached in Estepona, Marbella, Benahavís and Mijas, with plot, price and delivery dates.',
    path: '/new-build-villas-costa-del-sol.html',
    type: 'website'
  },
  'areas.html': {
    title: 'Where to Buy on the Costa del Sol: Area Guide 2026',
    description: 'Compare Marbella, Estepona, Benahavis, Nueva Andalucia, San Pedro and Mijas on price per m2, lifestyle and new-build supply before you choose where to buy.',
    path: '/areas.html',
    type: 'article'
  },
  'why-nueva.html': {
    title: 'Why Nueva Living | Independent Buyer\'s Agent, Costa del Sol',
    description: 'An independent buyer\'s agent for Costa del Sol new-builds: off-market access, developer-by-developer comparison, and no pressure to buy.',
    path: '/why-nueva.html',
    type: 'website',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: 'Why Choose Nueva Living',
      url: `${siteUrl}/why-nueva.html`,
      description: 'How Nueva Living supports international buyers comparing new developments on the Costa del Sol.'
    }
  },
  'advisory.html': {
    title: 'Off-Plan Buyer Advisory, Costa del Sol | Nueva Living',
    description: 'Independent help comparing Costa del Sol developers, contracts, payment schedules and bank guarantees before you reserve an off-plan home.',
    path: '/advisory.html',
    type: 'article',
    // The FAQ schema for this page is derived from the FAQ it actually
    // renders, in build_footer_pages.mjs, so it exists in all ten languages
    // and cannot drift from the visible text. The hardcoded English copy
    // that used to sit here duplicated it on the English page and covered
    // no other language.
  },
  'guide-how-buying-works.html': {
    title: 'How to Buy Off-Plan or a New-Build in Spain: 7 Steps (2026)',
    description: 'The seven steps to buying an off-plan or new-build home on the Costa del Sol: reservation, private contract, bank guarantee, legal checks and handover.',
    path: '/guide-how-buying-works.html',
    type: 'article',
    // The FAQ schema for this page is derived from the FAQ it actually
    // renders, in build_footer_pages.mjs, so it exists in all ten languages
    // and cannot drift from the visible text. The hardcoded English copy
    // that used to sit here duplicated it on the English page and covered
    // no other language.
  },
  'guide-off-plan-vs-resale.html': {
    title: 'Off-Plan vs Resale Property on the Costa del Sol (2026)',
    description: 'Off-plan vs resale on the Costa del Sol in 2026: price, payment structure, bank guarantees, LOE warranty, timelines and which one suits your plan.',
    path: '/guide-off-plan-vs-resale.html',
    type: 'article'
  },
  'guide-agency-developer-or-buyers-agent.html': {
    title: 'Agency, Developer or Buyer\'s Agent: Who to Buy Through',
    description: 'Buying a Costa del Sol new-build via a real estate agency, the developer or a buyer\'s agent: who pays the commission, what it costs you, what to check.',
    path: '/guide-agency-developer-or-buyers-agent.html',
    type: 'article'
  },
  'referrals.html': {
    title: 'Property Referral Program, Costa del Sol | Nueva Living',
    description: 'Introduce a buyer to Nueva Living and share our commission when their Costa del Sol new-build purchase completes. No cap on introductions.',
    path: '/referrals.html',
    type: 'article'
  },
  // The assistant connector page (build_footer_pages.mjs). The connector itself is the /mcp
  // rewrite in functionRedirects below.
  'ai.html': {
    title: 'Costa del Sol New Builds in ChatGPT and Claude | Nueva Living',
    description: 'Add Nueva Living to ChatGPT or Claude and search Costa del Sol new builds in your own words: photos, list prices, delivery dates and a map. Free, no login.',
    path: '/ai.html',
    type: 'website'
  },
  'about.html': {
    title: 'About Nueva Living | New-Build Specialists in Marbella',
    description: 'Meet Sasan Raftari, founder of Nueva Living. We work with 40+ developers across Marbella, Estepona and the Costa del Sol on new-build and off-plan homes.',
    path: '/about.html',
    type: 'website',
    // Person schema is added here rather than in build_footer_pages so it
    // sits alongside the WebPage/WebSite/BreadcrumbList that template already
    // writes, instead of duplicating them.
    //
    // The Organization node ships with it because the Person blocks reference
    // the company by @id. Without the node present, that reference dangles on
    // this page and a parser has to go find it on the homepage to resolve who
    // these people work for -- which is the one fact this page exists to
    // assert. The AboutPage names them as its subject for the same reason.
    schema: [
      organizationSchema(siteUrl, founderRefs(siteUrl)),
      ...personSchemas(siteUrl),
      {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: 'About Nueva Living',
        url: `${siteUrl}/about.html`,
        description: 'The people behind Nueva Living and how the firm works with buyers of new-build property on the Costa del Sol.',
        mainEntity: { '@id': organizationId(siteUrl) },
        about: FOUNDERS.map((person) => ({ '@id': personId(siteUrl, person) }))
      }
    ]
  },
  'contact.html': {
    title: 'Contact Nueva Living | Marbella & Costa del Sol',
    description: 'Tell us your budget, area and timing and we will send a personal shortlist of Costa del Sol new developments, usually within one working day.',
    path: '/contact.html',
    type: 'website'
  },
  'privacy-policy.html': {
    title: 'Privacy Policy | Nueva Living',
    description: 'Privacy policy information for Nueva Living enquiries, buyer communication and website contact forms.',
    path: '/privacy-policy.html',
    robots: 'noindex,follow',
    type: 'website'
  },
  'legal-notice.html': {
    title: 'Legal Notice | Nueva Living',
    description: 'Legal notice and website-use information for Nueva Living.',
    path: '/legal-notice.html',
    robots: 'noindex,follow',
    type: 'website'
  },
  'cookie-policy.html': {
    title: 'Cookie Policy | Nueva Living',
    description: 'Cookie policy information for the Nueva Living website.',
    path: '/cookie-policy.html',
    robots: 'noindex,follow',
    type: 'website'
  },
  'thank-you.html': {
    title: 'Request Received | Nueva Living',
    description: 'Thank you for contacting Nueva Living. Your private new-development request has been received.',
    path: '/thank-you.html',
    robots: 'noindex,follow',
    type: 'website'
  },
  'compare.html': {
    title: 'Compare Your Shortlist | Nueva Living',
    description: 'Compare the Costa del Sol developments you have saved to your shortlist, side by side.',
    path: '/compare.html',
    robots: 'noindex,follow',
    type: 'website'
  },
  '404.html': {
    title: 'Page Not Found | Nueva Living',
    description: 'The requested Nueva Living page could not be found.',
    path: '/404.html',
    robots: 'noindex,follow',
    type: 'website'
  }
};

for (const area of areas) {
  basePageMeta[area.output] = {
    title: area.seo.title,
    description: area.seo.description,
    path: `/${area.output}`,
    type: 'article',
    image: `${siteUrl}/${area.hero.image}`,
    schema: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: area.seo.title.replace(/ \| Nueva Living$/, ''),
      url: `${siteUrl}/${area.output}`,
      description: area.seo.description,
      about: {
        '@type': 'Place',
        name: area.name,
        containedInPlace: {
          '@type': 'AdministrativeArea',
          name: 'Costa del Sol, Malaga, Spain'
        }
      }
    }
  };
}

const cardLocationProjects = fs.existsSync(projectsDir)
  ? fs.readdirSync(projectsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(projectsDir, entry.name, 'project.json'))
    .filter((file) => fs.existsSync(file))
    .map((file) => JSON.parse(fs.readFileSync(file, 'utf8')))
    .sort((a, b) => (b.card?.label || '').length - (a.card?.label || '').length)
  : [];

function loadProjectPages() {
  // The published-project filter lives in lib/developments_facts.mjs, shared
  // with build_developments_locales.mjs so the count the English description
  // quotes and the count the nine translations quote cannot come apart.
  return loadPublishedProjects(root)
    .sort((a, b) => (a.card?.order ?? 999) - (b.card?.order ?? 999));
}

function projectAreaLabel(project) {
  // Shared with build_property_pages.mjs through scripts/lib/project_area.mjs:
  // that file labels the nine locale pages, this one the English page, and a
  // branch added to one copy and not the other used to give a project two
  // different areas.
  return projectAreaRule(project).englishLabel;
}

// Mirrors seoTitle() in build_property_pages.mjs -- leads with property
// type and area, since that is what buyers actually search for, not the
// project's own (often anonymized) name.
// Mirrors seoTitle() in build_property_pages.mjs, including its 60-char
// rule: search results truncate around there, and the descriptive half
// earns the click more than the brand suffix, which already shows in the
// URL and breadcrumb. Keep the two in step.
// Mirrors seoTitle() in build_property_pages: this one titles the English
// property pages, that one the locale variants, and they have to agree.
function projectSeoTitle(project) {
  // The Aug 2026 SEO audit supplies a hand-written title per development,
  // leading with the project name rather than the property type: nobody
  // outranks Idealista for "apartments in Marbella", but the project's own
  // name is what a buyer types after hearing it, and it is winnable outright.
  // Figures in these strings were validated against this project's own data
  // before being stored. Falls back to the generated pattern if absent.
  if (project.seo?.title) return project.seo.title;
  const area = projectAreaLabel(project);
  const type = project.hero?.type || 'New Development';
  const brand = ' | Nueva Living';
  const build = (t) => `${t} in ${area} — ${project.shortName || project.name}${brand}`;

  const full = build(type);
  if (full.length <= 60) return full;

  const withoutBrand = full.slice(0, -brand.length);
  if (withoutBrand.length <= 60) return withoutBrand;

  // These overrun because the type is a list -- "Apartments, Penthouses &
  // Garden Villas" is 38 characters before the area and the name even start.
  const firstType = type.split(/\s*[,&]\s*/)[0].trim();
  if (firstType && firstType !== type) {
    const shortened = build(firstType);
    if (shortened.length <= 60) return shortened;
    const bare = shortened.slice(0, -brand.length);
    if (bare.length <= 60) return bare;
  }
  return withoutBrand;
}

const projectPages = loadProjectPages();

// basePageMeta is a literal built before the projects are read, so the three
// type/facet titles are stamped with their live availability count here,
// once projectPages exists. Same number the H1 uses in build_segment_pages.
for (const [output, area] of [
  ['new-build-apartments-penthouses-marbella.html', 'marbella'],
  ['new-build-apartments-penthouses-mijas-fuengirola.html', 'mijas-fuengirola'],
  ['new-build-apartments-penthouses-estepona.html', 'estepona'],
  ['new-build-apartments-penthouses-nueva-andalucia.html', 'nueva-andalucia'],
  ['new-build-villas-estepona.html', 'new-build-villas-estepona.html'],
  ['new-build-villas-marbella.html', 'new-build-villas-marbella.html'],
  ['new-build-villas-costa-del-sol.html', 'new-build-villas-costa-del-sol.html'],
  ['new-build-homes-elviria-marbella.html', [
    'elviria-hills-residences',
    'laurel-hill-residences',
    'elviria-woodland-residences'
  ]],
  ['new-build-homes-san-pedro-guadalmina.html', [
    'marbella-west-garden-residences',
    'nueva-alcantara-residences',
    'alisios-residences',
    'cortijo-blanco-villa-collection',
    'salto-del-agua-residences'
  ]],
  ['new-build-homes-new-golden-mile.html', [
    'vista-alta-suites',
    'jardin-del-mar-residences',
    'cancelada-park',
    'meridian-golf-villas',
    'fairway-grove-villas',
    'el-campanario-golf-villa',
    'bel-air-villa-collection'
  ]]
]) {
  const entry = basePageMeta[output];
  if (entry?.title) entry.title = segmentTitle(entry.title, area);
}

// Same treatment for the developments index: the count is the live number of
// published projects, not a number that quietly goes stale as the portfolio
// grows.
{
  const entry = basePageMeta['developments.html'];
  // The description was written out longhand and was never given the same
  // treatment, so it sat at "30 developments" and "from EUR 305,000" while
  // the title beside it said 47 and the cheapest project had dropped to
  // EUR 274,000. Both numbers now come from the same place the title does.
  // The nine locale pages resolve the same placeholders from the same
  // function (build_developments_locales.mjs).
  if (entry?.description) {
    entry.description = fillDevelopmentsFacts(entry.description, developmentsFacts(projectPages));
  }
}
const nonDefaultLocales = LOCALES.filter((l) => l.code !== DEFAULT_LOCALE);
const htmlFiles = [
  ...baseHtmlFiles,
  ...projectPages.map((project) => project.output),
  // Locale variants (es/, fr/, de/, ru/, ar/) generated by
  // build_property_pages.mjs. These bypass injectSeo/seoBlock below (no
  // pageMeta entry) since their canonical/hreflang/OG tags are already
  // fully authored per-locale at render time in build_property_pages.mjs.
  ...projectPages.flatMap((project) => nonDefaultLocales
    .map((locale) => localizedPath(project.output, locale.code))
    .filter((file) => fs.existsSync(path.join(root, file)))),
  // Homepage locale variants (es/index.html, ar/index.html, ...) generated
  // by build_homepage_locales.mjs. Unlike the English homepage these are
  // already named "index.html" inside their own locale folder, so they
  // need no special rename on the way into dist -- htmlFiles copies them
  // as-is via writeHtml() below.
  ...nonDefaultLocales
    .map((locale) => `${locale.urlPrefix}/index.html`)
    .filter((file) => fs.existsSync(path.join(root, file))),
  // Locale variants of footer/legal/area/segment pages (guides, about,
  // contact, legal, area-*, new-build-apartments-penthouses-*, etc.)
  // generated by build_footer_pages.mjs and build_segment_pages.mjs. Like
  // the property-page locale variants above, these bypass injectSeo/seoBlock
  // below (no pageMeta entry) since their canonical/hreflang/OG tags are
  // already fully authored per-locale at render time.
  ...nonDefaultLocales.flatMap((locale) => baseHtmlFiles
    .map((file) => localizedPath(file, locale.code))
    .filter((file) => fs.existsSync(path.join(root, file))))
];

// The image a project page is shared with. hero is what the page itself
// leads with; card is the fallback for the handful of projects that only
// have one, and both are validated to exist by audit_site_consistency.
function projectShareImage(project) {
  const src = project.images?.hero?.src || project.images?.card?.src;
  return src ? `${siteUrl}/${src}` : socialImage;
}

const pageMeta = {
  ...basePageMeta,
  ...Object.fromEntries(projectPages.map((project) => [
    project.output,
    {
      title: projectSeoTitle(project),
      description: project.seo?.description || project.seoDescription || project.description || `${project.name} new development preview by Nueva Living.`,
      path: `/${project.output}`,
      type: 'website',
      // The link preview shows the project's own hero, the same image
      // build_property_pages.mjs puts on the nine locale pages. Without this
      // the English page fell through to socialImage, so every one of the
      // forty-six developments was shared -- WhatsApp, Slack, Facebook -- as
      // the same stock rooftop terrace belonging to none of them, while the
      // Spanish version of the same page showed the right house.
      image: projectShareImage(project)
    }
  ]))
};

const assetFiles = [
  'assets/liora/advisory-property.jpg',
  'assets/liora/advisory-property-1440.avif',
  'assets/liora/advisory-property-1440.webp',
  'assets/liora/advisory-property-2048.avif',
  'assets/liora/advisory-property-2048.webp',
  'assets/liora/apple-touch-icon.png',
  'assets/liora/favicon.ico',
  'assets/liora/favicon-16.png',
  'assets/liora/favicon-32.png',
  'assets/liora/liora-discovery.js',
  'assets/liora/liora-discovery-map.js',
  'assets/liora/liora-discovery-cluster.js',
  'assets/liora/liora-discovery-map.css',
  // The developments map, self-hosted: the libraries it draws with and the
  // vector archive it reads. The archive is a binary the browser fetches with
  // HTTP range requests, so it is copied byte for byte -- never listed in a
  // directory glob that minifies, compresses or runs images through tooling.
  'assets/liora/vendor/leaflet/leaflet.js',
  'assets/liora/vendor/leaflet/leaflet.css',
  'assets/liora/vendor/protomaps-leaflet/protomaps-leaflet.js',
  'assets/liora/vendor/LICENSES.txt',
  'assets/liora/vendor/VENDOR.json',
  'assets/liora/tiles/costa-del-sol.pmtiles',
  'assets/liora/liora-card-gallery.js',
  'assets/liora/liora-conversion.js',
  'assets/liora/nueva-tracking.js',
  'assets/liora/liora-favicon-512.png',
  'assets/liora/liora-pages.css',
  'assets/liora/liora-property.css',
  'assets/liora/liora-rtl.css',
  'assets/liora/liora-property.js',
  // The property template's stylesheet (generated, scoped to .v2) and script.
  'assets/liora/nueva-property-v2.css',
  'assets/liora/nueva-property-v2.js',
  'assets/liora/liora-calculator.js',
  'assets/liora/nueva-newsletter.css',
  'assets/liora/nueva-nav-interactions.css',
  'assets/liora/nueva-shortlist.css',
  'assets/liora/nueva-shortlist.js',
  'assets/liora/nueva-select.js',
  'assets/liora/nueva-solea.js',
  'assets/liora/nueva-signature.css',
  'assets/liora/nueva-signature.js',
  'assets/liora/nueva-majolica.css',
  'assets/liora/nueva-majolica.js',
  'assets/liora/nueva-tyrian.css',
  'assets/liora/nueva-tyrian.js',
  'assets/liora/nueva-versace.css',
  'assets/liora/nueva-versace.js',
  'assets/liora/nueva-bentley.css',
  'assets/liora/nueva-bentley.js',
  'assets/liora/nueva-marea.css',
  'assets/liora/nueva-marea.js',
  'assets/liora/nueva-tierraviva.css',
  'assets/liora/nueva-tierraviva.js',
  'assets/liora/nueva-location-map.css',
  'assets/liora/nueva-location-map.js',
  'assets/liora/liora-compare.css',
  'assets/liora/liora-compare.js',
  'assets/liora/nueva-system.css',
  'assets/liora/nueva-consent.css',
  'assets/liora/nueva-consent.js',
  'assets/liora/brand/nueva-living-hero-logo.png',
  'assets/liora/brand/nueva-living-hero-logo-sand.png',
  'assets/liora/brand/nueva-living-lockup-espresso.png',
  'assets/liora/brand/nueva-living-lockup-sand.png',
  'assets/liora/brand/nueva-living-hero-logo-transparent.png',
  'assets/liora/brand/nueva-living-hero-logo-sand-transparent.png',
  'assets/liora/brand/nueva-living-lockup-espresso-transparent.png',
  'assets/liora/brand/nueva-living-lockup-sand-transparent.png',
  'assets/liora/brand/nueva-living-lockup-sand-tight.png',
  'assets/liora/video/hero-desktop-v6.mp4',
  // Mobile ships two encodes of the same clip; the hero loader picks HEVC
  // where the browser can decode it. hero-mobile-v2.mp4 is deliberately not
  // listed -- it is no longer referenced, and it stays in the repo only as a
  // revert path.
  'assets/liora/video/hero-mobile-v5.mp4',
  'assets/liora/video/hero-mobile-v5-hevc.mp4',
];

const assetDirectories = [
  'assets/fonts/google',
  'assets/fonts/arabic',
  'assets/liora/areas',
  // Soléa's 3D avatar: the runtime, its model and posters, copied byte for byte.
  'assets/liora/solea',
  'assets/liora/cards',
  'assets/liora/data',
  'assets/liora/hero',
  'assets/liora/projects',
  'assets/liora/team',
  'assets/liora/viewing',
  // One 1200x630 link-preview picture per page, made by make_share_images.py.
  'assets/liora/share',
  // The majolica tile that the Design Hills stylesheet repeats as its ribbon, seams
  // and curtain. The logos in this folder are inlined into the pages at build time,
  // so only the tile is fetched.
  'assets/liora/signature-logos',
  'assets/nueva/advantages',
  'assets/nueva/journey',
  // 'content' is deliberately NOT published. It was, and that put every
  // project.json on the public web: crm.realName ("ZEW"), crm.realDeveloper
  // ("ConceptHomes"), internal price floors and ceilings -- the exact
  // information the anonymised listings exist to withhold. Nothing on the
  // site ever fetched it; the AI search function bundles its own catalog.
];

function copyFile(source, target) {
  fs.mkdirSync(path.dirname(target), { recursive: true });

  if (/\.(?:js|css)$/i.test(source)) {
    let lastError = null;

    for (let attempt = 0; attempt < 18; attempt += 1) {
      try {
        const firstRead = fs.readFileSync(source);
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 90);
        const stableRead = fs.readFileSync(source);

        if (!firstRead.equals(stableRead)) {
          throw new Error(`Asset changed while being read: ${source}`);
        }
        // vm.Script parses a classic script; Soléa's avatar is an ES module (export, import.meta),
        // which it cannot parse, so that folder is copied after the stable-read check alone.
        if (/\.js$/i.test(source) && !source.includes(`${path.sep}solea${path.sep}`)) {
          new vm.Script(stableRead.toString('utf8'), { filename: source });
        }

        fs.writeFileSync(target, stableRead);
        const written = fs.readFileSync(target);
        if (!written.equals(stableRead)) {
          throw new Error(`Incomplete asset copy: ${source}`);
        }
        return;
      } catch (error) {
        lastError = error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 120 * (attempt + 1));
      }
    }

    throw lastError || new Error(`Unable to copy stable asset: ${source}`);
  }

  const expectedSize = fs.statSync(source).size;
  let lastError = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      fs.copyFileSync(source, target);
      if (fs.statSync(target).size === expectedSize) return;
      lastError = new Error(`Incomplete asset copy: ${source}`);
    } catch (error) {
      lastError = error;
    }

    // APFS/iCloud-backed folders can briefly cancel large synchronous copies.
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60 * (attempt + 1));
  }

  throw lastError || new Error(`Unable to copy asset: ${source}`);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function absoluteUrl(file) {
  const meta = pageMeta[file];
  return `${siteUrl}${meta?.path || `/${file}`}`;
}

// The link preview. WhatsApp drops an og:image it finds too heavy -- the
// project heroes are 450-1000 KB, and the Design Hills and Ocho de Oro links
// went out with no picture at all -- and thirty-eight pages without a hero of
// their own all shared one stock terrace. make_share_images.py gives every page
// its own 1200x630 picture under 200 KB and records it in
// content/share-images.json; this points og:image and twitter:image at it on
// the English page and on its nine translations, whichever builder wrote them.
const shareManifestPath = path.join(root, 'content', 'share-images.json');
const shareManifest = fs.existsSync(shareManifestPath)
  ? JSON.parse(fs.readFileSync(shareManifestPath, 'utf8'))
  : {};

function applyShareImage(html, publicName) {
  const page = publicName.replace(/^[a-z]{2}\//, '');
  const entry = shareManifest[page];
  if (!entry) return html;
  const url = `${siteUrl}/${entry.file}`;
  let out = html
    .replace(/\s*<meta property="og:image:(?:width|height|type|secure_url)" content="[^"]*"\s*\/?>/g, '')
    .replace(/<meta name="twitter:image" content="[^"]*"/g, `<meta name="twitter:image" content="${url}"`);
  // A page whose builder wrote no og:image at all (the translated compare
  // pages) gets one beside its description, so it is not shared as a bare link.
  if (!/<meta property="og:image" content=/.test(out)) {
    out = out.replace(/(\n\s*)(<meta name="description" content="[^"]*"\s*\/?>)/i,
      (m, indent, tag) => `${indent}${tag}${indent}<meta property="og:image" content="">`);
  }
  out = out.replace(/(\s*)<meta property="og:image" content="[^"]*"\s*\/?>/, (m, indent) =>
    `${indent}<meta property="og:image" content="${url}">`
    + `${indent}<meta property="og:image:width" content="1200">`
    + `${indent}<meta property="og:image:height" content="630">`
    + `${indent}<meta property="og:image:type" content="image/jpeg">`);
  return out;
}

function seoBlock(file) {
  const meta = pageMeta[file];
  if (!meta) return '';
  const url = absoluteUrl(file);
  const shareImage = meta.image || socialImage;
  const lines = [
    `<link rel="canonical" href="${escapeHtml(url)}">`,
    meta.robots ? `<meta name="robots" content="${escapeHtml(meta.robots)}">` : '',
    `<meta property="og:site_name" content="Nueva Living">`,
    `<meta property="og:locale" content="en_GB">`,
    `<meta property="og:type" content="${escapeHtml(meta.type || 'website')}">`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}">`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}">`,
    `<meta property="og:url" content="${escapeHtml(url)}">`,
    `<meta property="og:image" content="${escapeHtml(shareImage)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(shareImage)}">`,
    meta.schema ? `<script type="application/ld+json">\n${JSON.stringify(meta.schema, null, 2)}\n  </script>` : ''
  ].filter(Boolean);
  return lines.map((line) => `  ${line}`).join('\n');
}

// One declaration per @id, per page.
//
// Several builders contribute JSON-LD to the same page, and more than one of
// them declared the organisation. Sixty-two pages carried
// nuevaliving.com/#organization twice, and on the homepage the two copies
// disagreed about the entity's type -- RealEstateAgent against Organization --
// and about its url, one with a trailing slash and one without. A consumer
// resolving that @id found two nodes contradicting each other about the same
// business.
//
// The individual duplicates are fixed at their source. This is the backstop:
// where the same @id is declared more than once on a page, the last and
// richest declaration is kept. /about is the case that needs it -- its
// organisation node carries the founder references that are the whole point of
// the page, and it has to survive the generic one.
// Every indexable page declares who published it.
//
// Nine locale versions of developments.html had no organisation node at all,
// because the English source carried a hand-written copy that the locale
// builder simply inherited -- and when that copy was removed, nothing put one
// back. Rather than listing the pages that need it, this makes it a property
// of every indexable page: if the node is absent after deduplication, the
// canonical one is added, with the description in the page's own language.
function ensureOrganisationSchema(html, locale) {
  if (/<meta name="robots" content="[^"]*noindex/i.test(html)) return html;
  const id = organizationId(siteUrl);
  for (const [, body] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let parsed;
    try { parsed = JSON.parse(body); } catch { continue; }
    for (const node of (Array.isArray(parsed) ? parsed : (parsed['@graph'] || [parsed]))) {
      if (node && node['@id'] === id && Object.keys(node).some((k) => k !== '@id' && k !== '@context')) {
        return html;
      }
    }
  }
  const schema = organizationSchema(siteUrl, {
    description: t('org.description', locale),
    slogan: t('org.slogan', locale)
  });
  const block = `  <script type="application/ld+json">\n${JSON.stringify(schema, null, 2)}\n  </script>\n`;
  return html.replace('</head>', `${block}</head>`);
}

function dedupeSchemaIds(html) {
  const pattern = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  const parse = (body) => { try { return JSON.parse(body); } catch { return null; } };
  const nodesOf = (parsed) => (Array.isArray(parsed) ? parsed : (parsed['@graph'] || [parsed]));
  // A node that carries only @id is a reference to an entity declared
  // elsewhere, not a second declaration of it, and must be left alone.
  const isDeclaration = (node) => node && typeof node === 'object' && node['@id']
    && Object.keys(node).some((key) => key !== '@id' && key !== '@context');

  const merged = new Map();
  const lastDeclaringBlock = new Map();
  let blockIndex = 0;
  for (const [, body] of html.matchAll(pattern)) {
    const parsed = parse(body);
    blockIndex += 1;
    if (!parsed) continue;
    for (const node of nodesOf(parsed)) {
      if (!isDeclaration(node)) continue;
      const previous = merged.get(node['@id']);
      merged.set(node['@id'], previous ? { ...previous, ...node } : node);
      lastDeclaringBlock.set(node['@id'], blockIndex);
    }
  }

  let index = 0;
  return html.replace(pattern, (whole, body) => {
    index += 1;
    const parsed = parse(body);
    if (!parsed) return whole;
    const wasArray = Array.isArray(parsed);
    const kept = [];
    for (const node of nodesOf(parsed)) {
      if (!isDeclaration(node)) { kept.push(node); continue; }
      // The merged node ships once, at its last declaration, so the richest
      // version wins -- /about's organisation carries the founder references
      // that are the whole point of that page.
      if (lastDeclaringBlock.get(node['@id']) !== index) continue;
      kept.push(merged.get(node['@id']));
    }
    if (!kept.length) return '';
    const payload = wasArray || kept.length > 1 ? kept : kept[0];
    return `<script type="application/ld+json">\n${JSON.stringify(payload, null, 2)}\n  </script>`;
  });
}

function stripSeo(html) {
  return html
    .replace(/\n\s*<link rel="canonical"[^>]*>/gi, '')
    .replace(/\n\s*<meta name="robots"[^>]*>/gi, '')
    .replace(/\n\s*<meta property="og:[^>]*>/gi, '')
    .replace(/\n\s*<meta name="twitter:[^>]*>/gi, '')
    .replace(/\n\s*<link rel="preconnect" href="https:\/\/fonts\.(?:googleapis|gstatic)\.com"[^>]*>/gi, '')
    .replace(/\n\s*<link href="https:\/\/fonts\.googleapis\.com[^>]*>/gi, '');
}

function injectFontPreloads(html) {
  if (!html.includes('assets/fonts/google/liora-fonts.css')) return html;
  const withoutLegacyPreloads = html.replace(
    /\n\s*<link rel="preload" href="assets\/fonts\/google\/(?:co3bmX5slCNuHLi8bLeY9MK7whWMhyjYqXtKky2F7g|8vIJ7ww63mVu7gt79mT7PkRXMw|JTUSjIg1_i6t8kCHKm459WlhyyTh89Y)\.woff2" as="font" type="font\/woff2" crossorigin>/gi,
    ''
  );
  return withoutLegacyPreloads.replace(
    /\n\s*<link rel="stylesheet" href="assets\/fonts\/google\/liora-fonts\.css">/i,
    `\n${fontPreloadBlock}\n  <link rel="stylesheet" href="assets/fonts/google/liora-fonts.css">`
  );
}

// The @font-face block is 796 bytes but was costing a full round trip as a
// render-blocking request, and it sat on the critical chain ahead of the LCP
// element (the hero paragraph): PSI measured 930ms of blocking for it.
//
// This inlining was already written, but its pattern required a bare
// `liora-fonts.css">` while the cache-busting rewrite had already turned the
// href into `liora-fonts.css?v=<hash>">`, so the replace silently matched
// nothing and every page shipped the extra request. The query string is now
// optional in both patterns.
function inlineFontStyles(html) {
  if (!html.includes('assets/fonts/google/liora-fonts.css')) return html;
  const inlined = fontCss.replace(/url\(\.\//g, 'url(assets/fonts/google/');
  return html.replace(
    /<link rel="stylesheet" href="assets\/fonts\/google\/liora-fonts\.css(?:\?v=[a-z0-9]+)?">/i,
    `<style data-nueva-fonts>${inlined}</style>`
  );
}

function minifyCss(css) {
  let output = '';
  let quote = '';

  for (let index = 0; index < css.length; index += 1) {
    const char = css[index];
    const next = css[index + 1];

    if (quote) {
      output += char;
      if (char === '\\') {
        output += next || '';
        index += 1;
      } else if (char === quote) {
        quote = '';
      }
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      output += char;
      continue;
    }

    if (char === '/' && next === '*') {
      const end = css.indexOf('*/', index + 2);
      index = end === -1 ? css.length : end + 1;
      continue;
    }

    if (/\s/.test(char)) {
      let cursor = index + 1;
      while (cursor < css.length && /\s/.test(css[cursor])) cursor += 1;
      const before = output.at(-1) || '';
      const after = css[cursor] || '';
      if (before && after && !/[{}:;,]/.test(before) && !/[{}:;,]/.test(after)) output += ' ';
      index = cursor - 1;
      continue;
    }

    output += char;
  }

  return output.replace(/;}/g, '}').trim();
}

function minifyInlineStyles(html) {
  return html.replace(/<style([^>]*)>([\s\S]*?)<\/style>/gi, (_, attributes, css) => (
    `<style${attributes}>${minifyCss(css)}</style>`
  ));
}

function optimizeHtml(html) {
  return minifyInlineStyles(inlineFontStyles(html))
    // The developments index used to open its title and its H1 with the live
    // project count. The count told a reader nothing they wanted, and it
    // spent characters that now carry the terms people actually search, so
    // the placeholder is stripped rather than resolved. The description below
    // still counts, where the number reads as inventory rather than as a
    // label.
    .replace(/\{devCount\}\s*/g, '')
    // Assets are immutable in production, so content hashes ensure every CSS
    // and form-handler revision reaches both new and returning visitors.
    .replace(
      /assets\/liora\/liora-pages\.css(?:\?v=[a-z0-9]+)?/gi,
      `${pagesStylesheetPath}?v=${pagesStylesheetVersion}`
    )
    .replace(
      /assets\/liora\/liora-property\.css(?:\?v=[a-z0-9]+)?/gi,
      `${propertyStylesheetPath}?v=${propertyStylesheetVersion}`
    )
    .replace(
      /assets\/liora\/liora-compare\.css(?:\?v=[a-z0-9]+)?/gi,
      `${compareStylesheetPath}?v=${compareStylesheetVersion}`
    )
    .replace(
      /assets\/liora\/liora-compare\.js(?:\?v=[a-z0-9]+)?/gi,
      `${compareScriptPath}?v=${compareScriptVersion}`
    )
    .replace(
      /assets\/liora\/nueva-system\.css(?:\?v=[a-z0-9]+)?/gi,
      `${systemStylesheetPath}?v=${systemStylesheetVersion}`
    )
    .replace(
      /assets\/liora\/liora-conversion\.js(?:\?v=[a-z0-9]+)?/gi,
      `${conversionScriptPath}?v=${conversionScriptVersion}`
    )
    .replace(
      /assets\/liora\/liora-discovery\.js(?:\?v=[a-z0-9]+)?/gi,
      `${discoveryScriptPath}?v=${discoveryScriptVersion}`
    )
    .replace(
      /assets\/liora\/liora-discovery-map\.js(?:\?v=[a-z0-9]+)?/gi,
      `${discoveryMapScriptPath}?v=${discoveryMapScriptVersion}`
    )
    .replace(
      /assets\/liora\/liora-discovery-map\.css(?:\?v=[a-z0-9]+)?/gi,
      `${discoveryMapStylesheetPath}?v=${discoveryMapStylesheetVersion}`
    )
    .replace(
      /assets\/liora\/liora-card-gallery\.js(?:\?v=[a-z0-9]+)?/gi,
      `${cardGalleryScriptPath}?v=${cardGalleryScriptVersion}`
    );
}

function injectSeo(html, file) {
  const meta = pageMeta[file];
  if (!meta) return html;

  let next = stripSeo(html)
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtml(meta.description)}">`)
    .replace(/nueva-living-home\.html/g, 'index.html');

  if (!next.includes('assets/fonts/google/liora-fonts.css')) {
    next = next.replace(
      /(\n\s*<link rel="stylesheet" href="assets\/liora\/liora-pages\.css">)/,
      `\n${fontPreloadBlock}\n  <link rel="stylesheet" href="assets/fonts/google/liora-fonts.css">$1`
    );
  }
  next = injectFontPreloads(next);

  const block = seoBlock(file);
  if (block) {
    next = next.replace(/(<meta name="description" content="[^"]*"\s*\/?>)/i, `$1\n${block}`);
  }
  return next;
}

// Google Tag Manager, installed on every page at packaging time: the
// loader as high in <head> as possible (right after <meta charset>), and
// the noscript iframe immediately after the opening <body> tag.
const GTM_ID = 'GTM-NKMT6NZL';
const GA4_ID = 'G-5WMQ4FZQCM';
// The two advertising tags. Both are public identifiers -- they are readable
// in the page source of every site that runs them -- so they live here beside
// the Google ones rather than in the environment.
//
// Empty means off, and off is the state the site ships in: nueva-tracking.js
// checks each before doing anything, so an unset ID costs nothing and breaks
// nothing. Fill them in and every existing business event starts reporting,
// with no other change. The Google Ads conversion labels go in
// ADS_CONVERSIONS in nueva-tracking.js.
// The same id lives in Netlify as META_DATASET_ID, which is what the
// Conversions API half of this sends to. They are one value in two places and
// nothing fails loudly if they drift: the browser would report to one dataset
// and the server to another, both would look alive, and every lead would be
// counted twice because deduplication only works within a dataset. Change
// them together.
const META_PIXEL_ID = '2712264015797471';
const GOOGLE_ADS_ID = '';
const gtmHeadSnippet = `<!-- Google Tag Manager + Google tag (gtag.js) -->
  <script>
    // The two Google tags together weigh ~445KB and were loading at
    // 250-500ms, straight through the critical path -- under simulated
    // slow 4G they starved the hero paint and pushed LCP out by seconds.
    //
    // Nothing is dropped. dataLayer and gtag() are defined immediately and
    // the usual gtm.start / js / config calls run right away, so every hit
    // is queued in order; both libraries replay that queue when they load.
    // Only the two script downloads are moved off the critical path, to
    // after load and then the first idle moment (with a timeout so they
    // still fire on a busy main thread), or to the first user interaction,
    // whichever comes first.
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    // Consent Mode v2 defaults, written before anything else touches
    // dataLayer. Everything measurable is denied until the visitor chooses,
    // and wait_for_update holds the tags briefly so a stored choice replayed
    // by nueva-consent.js arrives before the first hit rather than after it.
    gtag('consent', 'default', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
      functionality_storage: 'granted',
      security_storage: 'granted',
      wait_for_update: 500
    });
    dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
    gtag('js', new Date());
    // Our own visits. Opening any page with ?internal=1 marks this browser (and ?internal=0 clears it),
    // so a phone or a laptop away from the office is recognised where an IP address would not be.
    // GA4 then holds the hits under traffic_type=internal for its Internal traffic filter to exclude.
    var internalVisit = false;
    try {
      var internalFlag = /[?&]internal=([01])/.exec(window.location.search);
      if (internalFlag) {
        if (internalFlag[1] === '1') window.localStorage.setItem('nueva_internal', '1');
        else window.localStorage.removeItem('nueva_internal');
      }
      internalVisit = window.localStorage.getItem('nueva_internal') === '1';
    } catch (err) {
      internalVisit = false;
    }
    if (internalVisit) gtag('set', { traffic_type: 'internal' });
    gtag('config', '${GA4_ID}');
    ${GOOGLE_ADS_ID ? `gtag('config', '${GOOGLE_ADS_ID}');` : ''}
    // Read by nueva-tracking.js. Set here so the tags cannot drift apart:
    // one place defines whether an ad platform is on.
    window.NUEVA_META_PIXEL_ID = '${META_PIXEL_ID}';
    window.NUEVA_GOOGLE_ADS_ID = '${GOOGLE_ADS_ID}';
    (function (w, d) {
      var started = false;
      function start() {
        if (started) return;
        started = true;
        // Only the container. GA4 used to be loaded directly here as well,
        // but the container already carries a GA4 tag and fetches gtag.js
        // itself -- the network showed gtag/js?id=<GA4> twice, ~182KB
        // duplicated, and it was the single largest slice of unused
        // JavaScript on the page. dataLayer and the gtag() shim below stay,
        // so every queued hit still replays through the container.
        ['https://www.googletagmanager.com/gtm.js?id=${GTM_ID}'].forEach(function (src) {
          var s = d.createElement('script');
          s.async = true;
          s.src = src;
          d.head.appendChild(s);
        });
      }
      function schedule() {
        if ('requestIdleCallback' in w) w.requestIdleCallback(start, { timeout: 3000 });
        else w.setTimeout(start, 1200);
      }
      // Never let a real interaction go unmeasured while we are waiting.
      ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (evt) {
        w.addEventListener(evt, start, { once: true, passive: true });
      });
      if (d.readyState === 'complete') schedule();
      else w.addEventListener('load', schedule, { once: true });
    })(window, document);
  </script>
  <!-- End Google Tag Manager + Google tag -->`;
// The cookie banner. It is the one new visible surface on the site, and it
// exists because GA4 and the tag container were loading unconditionally: in
// Spain that is an LSSI problem, and in the EEA Google restricts ads
// personalisation and remarketing without consent signals.
//
// Accept and reject are the same size and weight. A quieter reject button is
// what EU regulators have repeatedly ruled is not a free choice.
function consentBanner(locale) {
  const policy = localizedPath('cookie-policy.html', locale);
  return `<div class="nueva-consent" data-consent-banner role="dialog" aria-modal="false"`
    + ` aria-label="${escapeHtml(t('consent.regionLabel', locale))}">
    <div class="nueva-consent-inner">
      <div class="nueva-consent-text">
        <p class="nueva-consent-heading">${escapeHtml(t('consent.heading', locale))}</p>
        <p class="nueva-consent-body">${escapeHtml(t('consent.body', locale))}
          <a href="${escapeHtml(policy)}">${escapeHtml(t('consent.policyLink', locale))}</a></p>
      </div>
      <div class="nueva-consent-actions">
        <button type="button" class="nueva-consent-button" data-consent-action="reject">${escapeHtml(t('consent.essentialOnly', locale))}</button>
        <button type="button" class="nueva-consent-button nueva-consent-button--primary" data-consent-action="accept">${escapeHtml(t('consent.acceptAll', locale))}</button>
      </div>
    </div>
  </div>`;
}

const gtmBodySnippet = `<!-- Google Tag Manager (noscript) -->
  <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${GTM_ID}"
  height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
  <!-- End Google Tag Manager (noscript) -->`;

// Google Analytics 4, alongside GTM. Both are Google tags but separate
// products: GTM is the container, GA4 the analytics property. Loading
// gtag.js directly means GA4 reports even if no GA4 tag is configured
// inside the GTM container. They share window.dataLayer safely -- gtag()
// pushes onto the same queue GTM already created.
function injectConsent(html, locale) {
  if (html.includes('data-consent-banner')) return html;
  let out = html;
  // Withdrawing consent has to be as easy as giving it, so the footer carries
  // a control that reopens the banner. It sits after the cookie policy link,
  // where a reader already goes looking for this.
  if (!out.includes('data-consent-reopen')) {
    const policyLink = new RegExp(
      `(<li><a href="[^"]*${localizedPath('cookie-policy.html', locale).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>[^<]*</a></li>)`
    );
    out = out.replace(policyLink, (match) => `${match}\n            <li><button type="button" class="nueva-consent-reopen" data-consent-reopen>`
      + `${escapeHtml(t('consent.manage', locale))}</button></li>`);
  }
  // Before the system stylesheet, not after: that one has to stay last so it
  // wins the cascade, and an audit rule enforces it. The banner's own
  // selectors are unique, so nothing here needs to come later.
  if (!out.includes('data-nueva-consent')) {
    const consentInline = `<style data-nueva-consent>${consentStylesheetCss}</style>`;
    const systemInline = '<style data-nueva-system>';
    const systemLink = /<link rel="stylesheet" href="[^"]*nueva-system\.css[^"]*"[^>]*>/i;
    if (out.includes(systemInline)) {
      out = out.replace(systemInline, `${consentInline}\n  ${systemInline}`);
    } else if (systemLink.test(out)) {
      out = out.replace(systemLink, (m) => `${consentInline}\n  ${m}`);
    } else {
      out = out.replace(/<\/head>/i, `  ${consentInline}\n</head>`);
    }
  }
  out = out.replace(/\n<\/body>/i,
    `\n  ${consentBanner(locale)}\n  <script src="assets/liora/nueva-consent.js" defer><\/script>\n</body>`);
  return out;
}

function injectGtm(html) {
  let next = html;
  // Warm the connection to Google's tag origin. Both GTM and GA4 load from
  // it, so paying DNS + TLS once up front keeps them off the critical path.
  if (!next.includes('rel="preconnect" href="https://www.googletagmanager.com"')) {
    next = next.replace(/<meta charset=[^>]*>/i, (m) =>
      `${m}\n  <link rel="preconnect" href="https://www.googletagmanager.com" crossorigin>\n  <link rel="dns-prefetch" href="https://www.googletagmanager.com">`);
  }
  const hasGtm = next.includes(`id=${GTM_ID}`) || next.includes(`'${GTM_ID}'`);
  const hasGa4 = next.includes(GA4_ID);
  if (hasGtm && hasGa4) return next;

  const headBlock = gtmHeadSnippet;

  const charsetMatch = next.match(/<meta charset=[^>]*>/i);
  if (charsetMatch) {
    next = next.replace(charsetMatch[0], `${charsetMatch[0]}\n  ${headBlock}`);
  } else {
    next = next.replace(/<head>/i, `<head>\n  ${headBlock}`);
  }
  if (!hasGtm) {
    next = next.replace(/<body([^>]*)>/i, (m) => `${m}\n  ${gtmBodySnippet}`);
  }
  return next;
}

function injectConversion(html) {
  if (html.includes('assets/liora/liora-conversion.js')) return html;
  return html.replace(
    /\n<\/body>/i,
    '\n  <script src="assets/liora/liora-conversion.js" defer></script>\n</body>'
  );
}

function injectTracking(html) {
  if (html.includes(trackingScriptPath)) return html;
  return html.replace(
    /\n<\/head>/i,
    `\n  <script src="${trackingScriptPath}?v=${trackingScriptVersion}" defer></script>\n</head>`
  );
}

function injectShortlist(html) {
  let next = html;
  if (!next.includes(shortlistStylesheetPath)) {
    next = next.replace(
      /\n<\/head>/i,
      `\n  <link rel="stylesheet" href="${shortlistStylesheetPath}?v=${shortlistStylesheetVersion}" media="print" onload="this.media='all'">\n  <noscript><link rel="stylesheet" href="${shortlistStylesheetPath}?v=${shortlistStylesheetVersion}"></noscript>\n</head>`
    );
  }
  if (!next.includes(shortlistScriptPath)) {
    next = next.replace(
      /\n<\/body>/i,
      `\n  <script src="${shortlistScriptPath}?v=${shortlistScriptVersion}" defer></script>\n</body>`
    );
  }
  return next;
}

function injectSelect(html) {
  // Only pages that carry a <select>: the list it draws has nothing to do
  // elsewhere. See nueva-select.js for why the native list is replaced.
  if (html.includes(selectScriptPath) || !/<select[\s>]/i.test(html)) return html;
  return html.replace(
    /\n<\/body>/i,
    `\n  <script src="${selectScriptPath}?v=${selectScriptVersion}" defer></script>\n</body>`
  );
}

function injectSolea(html) {
  if (html.includes(soleaScriptPath)) return html;
  return html.replace(
    /\n<\/body>/i,
    `\n  <script src="${soleaScriptPath}?v=${soleaScriptVersion}" data-avatar-version="${soleaAvatarVersion}" defer></script>\n</body>`
  );
}

function injectNavInteractions(html) {
  if (html.includes(navInteractionsStylesheetPath)) return html;
  return html.replace(
    /\n<\/head>/i,
    `\n  <link rel="stylesheet" href="${navInteractionsStylesheetPath}?v=${navInteractionsStylesheetVersion}" media="print" onload="this.media='all'">\n  <noscript><link rel="stylesheet" href="${navInteractionsStylesheetPath}?v=${navInteractionsStylesheetVersion}"></noscript>\n</head>`
  );
}

// Inlined rather than linked. This was the only truly render-blocking
// stylesheet left on every page: an extra round trip before first paint,
// worth ~300ms on a slow connection. It cannot simply be deferred --
// it styles the nav controls and language switcher, which are above the
// fold, so loading it late would flash unstyled controls.
//
// At ~17KB (a few KB gzipped) inlining is the better trade: same CSS, same
// position (last in <head>, so cascade order is unchanged), one less
// blocking request. Pages already inline their critical CSS the same way.
const systemStylesheetCss = fs.readFileSync(path.join(root, systemStylesheetPath), 'utf8');
// Inlined rather than linked: at 4.4 KB it cost a render-blocking request of its own
// at the tail of the critical chain, ~220 ms on the homepage, for a banner that is
// hidden on most visits. Same treatment the system stylesheet already gets.
const consentStylesheetCss = fs.readFileSync(path.join(root, 'assets/liora/nueva-consent.css'), 'utf8');

// Descriptions are translated by find/replace keyed on the English text, so
// trimming them at the source would stop the entries matching and leave the
// locale pages in English. Doing it here, on the finished page, works the
// same for every language and every kind of page regardless of which builder
// produced it. 85 pages were shipping descriptions past the point Google
// shows, several of them cut mid-word.
function clampMetaDescriptions(html) {
  return html.replace(
    /(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")([^"]*)(")/g,
    (match, head, body, tail) => `${head}${escapeAttribute(clampDescription(decodeAttribute(body)))}${tail}`
  );
}

function decodeAttribute(value) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function escapeAttribute(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Cache-busting, applied to the finished page rather than trusted to each
// builder. Several of them emitted `liora-rtl.css` with no ?v= at all, and
// the homepage builder had one hardcoded to '1' -- so on 24 pages the URL
// never changed and browsers kept serving whatever they had cached. A fix
// would land on the property pages, whose links are versioned, and appear
// "reverted" everywhere else until the visitor cleared their cache. Stamping
// every local asset link here means it cannot depend on which builder wrote
// the page.
const assetVersionCache = new Map();

function versionFor(relativePath) {
  if (!assetVersionCache.has(relativePath)) {
    try {
      assetVersionCache.set(relativePath, contentVersion(relativePath));
    } catch (error) {
      assetVersionCache.set(relativePath, null);
    }
  }
  return assetVersionCache.get(relativePath);
}

function stampAssetVersions(html) {
  return html.replace(
    /(<(?:link|script)\b[^>]*?(?:href|src)=")((?:\.\.\/)*assets\/[^"?]+\.(?:css|js))(\?v=[^"]*)?(")/g,
    (match, head, url, existing, tail) => {
      const relative = url.replace(/^(?:\.\.\/)+/, '');
      const version = versionFor(relative);
      if (!version) return match;
      return `${head}${url}?v=${version}${tail}`;
    }
  );
}

// A skip link, injected once here rather than into the seven page templates
// that each carry their own <body> markup. Hidden until it takes focus, so it
// changes nothing about how the site looks; the first Tab on any page now
// jumps past the navigation instead of walking through it.
function injectSkipLink(html, locale, publicName) {
  if (html.includes('data-skip-link')) return html;
  const target = /<main\b[^>]*\sid="/.test(html) ? null : '<main';
  const withId = target
    ? html.replace(/<main\b/, '<main id="main-content"')
    : html;
  const label = t('a11y.skipToContent', locale);
  // On a locale page <base href="../"> would resolve a bare "#main-content"
  // against the site root, so the first Tab would leave the page.
  const href = qualifyFragmentLinks('<a href="#main-content">', publicName, locale)
    .replace(/^<a href="|">$/g, '');
  return withId.replace(
    /(<body[^>]*>)/i,
    `$1\n  <a class="skip-link" data-skip-link href="${href}">${label}</a>`
  );
}

function injectSystemStyles(html) {
  if (html.includes(systemStylesheetPath) || html.includes('data-nueva-system')) return html;
  return html.replace(
    /\n<\/head>/i,
    `\n  <style data-nueva-system>${systemStylesheetCss}</style>\n</head>`
  );
}

function newsletterMarkup(locale = DEFAULT_LOCALE) {
  const privacyHref = `/${localizedPath('privacy-policy.html', locale)}`;
  const consent = t('newsletter.consent', locale, { privacyHref });
  return `    <section class="footer-newsletter-band">
    <section class="footer-newsletter" aria-labelledby="footer-newsletter-title">
      <div class="footer-newsletter-copy">
        <span class="footer-newsletter-kicker">${t('newsletter.kicker', locale)}</span>
        <h2 id="footer-newsletter-title">${t('newsletter.title', locale)}</h2>
        <p>${t('newsletter.intro', locale)}</p>
      </div>
      <form class="footer-newsletter-form" name="nueva-newsletter" method="POST" action="/.netlify/functions/nueva-lead" data-crm-lead data-newsletter-form data-submitting-label="${t('newsletter.submitting', locale)}" data-success-label="${t('newsletter.success', locale)}" data-submitting-message="${t('newsletter.submittingMessage', locale)}" data-success-message="${t('newsletter.successMessage', locale)}" data-error-message="${t('newsletter.errorMessage', locale)}">
        <input type="hidden" name="request_context" value="Newsletter signup">
        <input type="hidden" name="message" value="Newsletter subscription request">
        <input type="hidden" name="consent" value="true">
        <input type="hidden" name="consent_text" value="${t('newsletter.consentText', locale)}">
        <label class="footer-newsletter-honeypot" aria-hidden="true">${t('newsletter.website', locale)}<input name="website" tabindex="-1" autocomplete="off"></label><input type="text" name="honeypot" tabindex="-1" autocomplete="off" aria-hidden="true" style="display:none">
        <div class="footer-newsletter-fields">
          <label class="footer-newsletter-field">
            <span>${t('newsletter.firstName', locale)}</span>
            <input name="first_name" type="text" autocomplete="given-name" placeholder="${t('newsletter.firstName', locale)}" required>
          </label>
          <label class="footer-newsletter-field">
            <span>${t('newsletter.lastName', locale)}</span>
            <input name="last_name" type="text" autocomplete="family-name" placeholder="${t('newsletter.lastName', locale)}" required>
          </label>
          <label class="footer-newsletter-field footer-newsletter-field--email">
            <span>${t('newsletter.emailAddress', locale)}</span>
            <input name="email" type="email" autocomplete="email" inputmode="email" placeholder="you@email.com" required>
          </label>
          <button class="footer-newsletter-submit" type="submit">${t('newsletter.subscribe', locale)}</button>
        </div>
        <div class="footer-newsletter-meta">
          <label class="footer-newsletter-consent">
            <input name="marketing_opt_in" type="checkbox" required>
            <span>${consent}</span>
          </label>
          <span class="form-response" aria-live="polite"></span>
        </div>
      </form>
    </section>
    </section>`;
}

function injectNewsletter(html, locale = DEFAULT_LOCALE) {
  let next = html;
  if (!next.includes(newsletterStylesheetPath)) {
    next = next.replace(
      /\n<\/head>/i,
      `\n  <link rel="stylesheet" href="${newsletterStylesheetPath}?v=${newsletterStylesheetVersion}" media="print" onload="this.media='all'">\n  <noscript><link rel="stylesheet" href="${newsletterStylesheetPath}?v=${newsletterStylesheetVersion}"></noscript>\n</head>`
    );
  }
  if (!next.includes('data-newsletter-form') && /<footer(?:\s[^>]*)?>/i.test(next)) {
    // The last footer is the page footer; earlier matches may be semantic
    // attribution elements inside testimonials.
    const footerMatches = [...next.matchAll(/<footer(?:\s[^>]*)?>/gi)];
    const siteFooter = footerMatches.at(-1);
    if (siteFooter) {
      // Before the opening tag, not after it. The band used to be the first
      // section inside <footer> and therefore sat on the dark ground; it is
      // its own cream block above the footer now.
      const insertAt = siteFooter.index;
      next = `${next.slice(0, insertAt)}\n${newsletterMarkup(locale)}${next.slice(insertAt)}`;
    }
  }
  return next;
}

// Conservative, dependency-free JS minifier: strips comments and collapses
// whitespace while tracking string/template-literal state so nothing inside
// quotes is ever touched. Does not attempt regex-literal detection -- safe
// for this codebase today (verified no regex literals in the homepage
// controller), but a future edit that adds one should re-check this.
function minifyJs(js) {
  let output = '';
  let quote = '';
  let lineHasContent = false;

  for (let index = 0; index < js.length; index += 1) {
    const char = js[index];
    const next = js[index + 1];

    if (quote) {
      output += char;
      if (char === '\\') {
        output += next || '';
        index += 1;
      } else if (char === quote) {
        quote = '';
      }
      continue;
    }

    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      output += char;
      lineHasContent = true;
      continue;
    }

    if (char === '/' && next === '/') {
      const end = js.indexOf('\n', index + 2);
      index = end === -1 ? js.length : end - 1;
      continue;
    }

    if (char === '/' && next === '*') {
      const end = js.indexOf('*/', index + 2);
      index = end === -1 ? js.length : end + 1;
      continue;
    }

    if (char === '\n') {
      if (lineHasContent) output += '\n';
      lineHasContent = false;
      continue;
    }

    if (char === ' ' || char === '\t') {
      let cursor = index + 1;
      while (cursor < js.length && (js[cursor] === ' ' || js[cursor] === '\t')) cursor += 1;
      if (lineHasContent && cursor < js.length && js[cursor] !== '\n') output += ' ';
      index = cursor - 1;
      continue;
    }

    output += char;
    lineHasContent = true;
  }

  return output.trim();
}

function externalizeHomepageController(html, publicName) {
  if (publicName !== 'index.html') return html;

  const controllerPattern = /<script>\s*(document\.addEventListener\('DOMContentLoaded',[\s\S]*?)\s*<\/script>/;
  const match = html.match(controllerPattern);
  if (!match) throw new Error('Homepage controller script was not found');

  const controller = `${minifyJs(match[1].trim())}\n`;
  const controllerVersion = createHash('sha256')
    .update(controller)
    .digest('hex')
    .slice(0, 12);
  const target = path.join(dist, 'assets/liora/nueva-homepage.js');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, controller);

  return html.replace(
    controllerPattern,
    `<script src="assets/liora/nueva-homepage.js?v=${controllerVersion}" defer></script>`
  );
}

// A locale copy inherits its English page's robots directive.
//
// pageMeta is keyed by the English filename, so es/privacy-policy.html and
// its four siblings matched nothing and shipped with no robots meta at all
// -- indexable, while the English original they are translated from is
// noindex,follow and while the sitemap deliberately omits them. That is a
// contradictory instruction to Google: excluded from the index by intent,
// discoverable in practice. Inheriting the directive makes the whole
// cluster agree, and brings the indexable-page count back in line with the
// 198 URLs the sitemap lists.
function inheritLocaleRobots(html, publicName) {
  const prefix = publicName.includes('/') ? publicName.split('/')[0] : '';
  if (!LOCALES.some((locale) => locale.urlPrefix === prefix)) return html;
  const robots = pageMeta[publicName.slice(prefix.length + 1)]?.robots;
  if (!robots || /<meta name="robots"/i.test(html)) return html;
  return html.replace(
    /(<meta name="description" content="[^"]*"\s*\/?>)/i,
    `$1\n  <meta name="robots" content="${escapeHtml(robots)}">`
  );
}

// Every page linked its homepage as index.html -- the logo, the breadcrumb and
// the ten-language switcher -- and /index.html answers 301 to /. That put 4,928
// internal links through a redirect: harmless to a visitor, but each one is a
// hop a crawler has to make and a link Google credits to a URL that is not the
// canonical. Link the folder instead. Bare "index.html" becomes "./", which on
// an English page is the root and on a locale page (base "../") is the root as
// well; "sv/index.html" becomes "sv/". Only href attributes are touched: the
// scripts that compare location.pathname against index.html are left alone.
function linkHomesByCanonicalUrl(html) {
  return html.replace(
    /(\shref=")(\/?)((?:[a-z]{2}\/)?)index\.html(?=["#?])/g,
    (_, attr, slash, locale) => `${attr}${slash}${locale || (slash ? '' : './')}`
  );
}

function writeHtml(source, target, publicName) {
  const html = fs.readFileSync(source, 'utf8');
  fs.mkdirSync(path.dirname(target), { recursive: true });
// The discovery cards are rendered once in English and the locale pages are
// produced by translating the rendered HTML, so the search tokens in
// data-tags stayed English on all nine locales. Nothing looked broken -- the
// chips are invisible -- but a Swedish visitor typing "havsutsikt" matched
// nothing, because the card only ever carried "Sea Views".
//
// The translated token is ADDED, not substituted: English queries and the
// existing filter chips keep working exactly as before, and the locale gains
// its own vocabulary on top.
const DISCOVERY_TAG_ATTRS = [
  'data-tags', 'data-lifestyle', 'data-architecture', 'data-practical', 'data-investment'
];
let discoveryTagDictionary = null;

function loadDiscoveryTagDictionary() {
  if (discoveryTagDictionary) return discoveryTagDictionary;
  const file = path.join(root, 'content', 'i18n', 'tags.json');
  discoveryTagDictionary = JSON.parse(fs.readFileSync(file, 'utf8'));
  return discoveryTagDictionary;
}

// The four hand-authored pages (404, compare, developments, thank-you) carry
// a static copy of the nav disclosures, so they kept the English "Areas" label
// and English area names beside nav items that were translated -- the area
// names have no translation entries precisely because Spanish, French and the
// rest spell them the same, and only Russian and Arabic ever needed one.
//
// Regenerating the block from the same renderer the builders use is what stops
// these copies drifting again; patching the labels in place would not.
// The project card's location line had no translation path at all.
//
// Cards are rendered once in English and translated afterwards by literal
// replacement, and card.description has a pass for exactly that -- but the
// location eyebrow above the price never got one. So a Russian listing page
// showed "Elviria West" and "Marbella East" above prices written in roubles'
// own formatting, on every page that carries a card.
//
// Only ru and ar need this in practice, but the pass is locale-generic: a
// label is replaced wherever the project supplies a translated one.
function localiseCardLocations(html, locale) {
  let out = html;
  for (const project of cardLocationProjects) {
    const english = project.card?.label;
    const translated = project.i18n?.[locale]?.card?.label;
    if (!english || !translated || english === translated) continue;
    out = out.split(`<div class="dev-loc">${english}</div>`)
      .join(`<div class="dev-loc">${translated}</div>`);
  }
  return out;
}

function localiseNavDisclosures(html, locale) {
  const menus = { Areas: renderAreasMenu(locale), Guides: renderGuidesMenu(locale) };
  return html.replace(
    /<details class="nav-dropdown" data-nav-dropdown>\s*<summary class="nav-dropdown-toggle">\s*<span>(Areas|Guides)<\/span>[\s\S]*?<\/details>/g,
    (whole, label) => menus[label] || whole
  );
}

function localiseDiscoveryTags(html, locale) {
  if (locale === DEFAULT_LOCALE) return html;
  const dict = loadDiscoveryTagDictionary();
  return html.replace(
    new RegExp(`(${DISCOVERY_TAG_ATTRS.join('|')})="([^"]*)"`, 'g'),
    (whole, attrName, value) => {
      const tokens = value.split('|').map((t) => t.trim()).filter(Boolean);
      if (!tokens.length) return whole;
      const out = [];
      for (const token of tokens) {
        out.push(token);
        // The attribute is already HTML-encoded, so "Apartments &amp; Villas"
        // never matched its dictionary key and shipped English.
        const translated = dict[token.replace(/&amp;/g, '&')]?.[locale];
        if (translated && translated !== token) out.push(translated);
      }
      return `${attrName}="${out.join('|')}"`;
    }
  );
}

// Gallery chrome is written once in English by card_gallery.mjs and reaches
// every page type that renders a project card. build_developments_locales.mjs
// translated the dot labels, but only on developments.html -- so the same
// buttons sat in English on 300 property pages, 70 segment pages and every
// area page, on all nine locales. Nothing visible: they are aria-labels and
// tooltips, which is exactly why nobody saw them.
const GALLERY_CHROME = {
  'More actions': { es: 'Más acciones', fr: 'Plus d\u2019actions', de: 'Weitere Aktionen', ru: 'Другие действия', ar: 'المزيد من الإجراءات', nl: 'Meer acties', pl: 'Więcej działań', sv: 'Fler åtgärder', no: 'Flere handlinger' },
  'View all photos': { es: 'Ver todas las fotos', fr: 'Voir toutes les photos', de: 'Alle Fotos ansehen', ru: 'Смотреть все фото', ar: 'عرض جميع الصور', nl: 'Alle foto\u2019s bekijken', pl: 'Zobacz wszystkie zdjęcia', sv: 'Visa alla bilder', no: 'Se alle bilder' },
  'Share this project': { es: 'Compartir este proyecto', fr: 'Partager ce projet', de: 'Dieses Projekt teilen', ru: 'Поделиться проектом', ar: 'مشاركة هذا المشروع', nl: 'Dit project delen', pl: 'Udostępnij tę inwestycję', sv: 'Dela projektet', no: 'Del prosjektet' },
  'Previous image': { es: 'Imagen anterior', fr: 'Image précédente', de: 'Vorheriges Bild', ru: 'Предыдущее фото', ar: 'الصورة السابقة', nl: 'Vorige afbeelding', pl: 'Poprzednie zdjęcie', sv: 'Föregående bild', no: 'Forrige bilde' },
  'Next image': { es: 'Imagen siguiente', fr: 'Image suivante', de: 'Nächstes Bild', ru: 'Следующее фото', ar: 'الصورة التالية', nl: 'Volgende afbeelding', pl: 'Następne zdjęcie', sv: 'Nästa bild', no: 'Neste bilde' }
};
const SHOW_IMAGE = {
  es: 'Imagen {n} de {m}', fr: 'Image {n} sur {m}', de: 'Bild {n} von {m}', ru: 'Фото {n} из {m}',
  ar: 'الصورة {n} من {m}', nl: 'Afbeelding {n} van {m}', pl: 'Zdjęcie {n} z {m}',
  sv: 'Bild {n} av {m}', no: 'Bilde {n} av {m}'
};

// The same class as the gallery chrome, but with a proper noun inside, so a
// plain string swap cannot reach them: "Explore the Marbella area guide",
// "Rio Real Townhouses media viewer", "Contact Sasan Raftari". The name stays,
// the sentence around it does not.
const CHROME_TEMPLATES = [
  {
    pattern: /aria-label="Explore the (.+?) area guide"/g,
    byLocale: { es: 'Explorar la guía de {name}', fr: 'Découvrir le guide de {name}', de: 'Zum Gebietsführer {name}', ru: 'Открыть гид по району {name}', ar: 'استكشاف دليل منطقة {name}', nl: 'Bekijk de gebiedsgids {name}', pl: 'Zobacz przewodnik po {name}', sv: 'Utforska områdesguiden {name}', no: 'Utforsk områdeguiden {name}' }
  },
  {
    pattern: /aria-label="(.+?) media viewer"/g,
    byLocale: { es: 'Visor multimedia de {name}', fr: 'Visionneuse média {name}', de: 'Medienansicht {name}', ru: 'Медиапросмотр {name}', ar: 'عارض وسائط {name}', nl: 'Mediaviewer {name}', pl: 'Przeglądarka multimediów {name}', sv: 'Bildvisare {name}', no: 'Bildeviser {name}' }
  },
  {
    pattern: /aria-label="Contact (.+?)"/g,
    byLocale: { es: 'Contactar con {name}', fr: 'Contacter {name}', de: '{name} kontaktieren', ru: 'Связаться с {name}', ar: 'التواصل مع {name}', nl: 'Contact opnemen met {name}', pl: 'Skontaktuj się z {name}', sv: 'Kontakta {name}', no: 'Kontakt {name}' }
  }
];
const CHROME_LITERALS = {
  'Off-plan vs resale comparison': { es: 'Comparativa sobre plano y segunda mano', fr: 'Comparatif sur plan et revente', de: 'Vergleich Off-Plan und Wiederverkauf', ru: 'Сравнение: офф-план и вторичный рынок', ar: 'مقارنة بين الشراء على المخطط وإعادة البيع', nl: 'Vergelijking off-plan en bestaande bouw', pl: 'Porównanie: rynek pierwotny i wtórny', sv: 'Jämförelse: på ritning och begagnat', no: 'Sammenligning: på tegning og bruktbolig' },
  'Rate type': { es: 'Tipo de interés', fr: 'Type de taux', de: 'Zinsart', ru: 'Тип ставки', ar: 'نوع الفائدة', nl: 'Rentetype', pl: 'Rodzaj oprocentowania', sv: 'Räntetyp', no: 'Rentetype' },
  'First name': { es: 'Nombre', fr: 'Prénom', de: 'Vorname', ru: 'Имя', ar: 'الاسم الأول', nl: 'Voornaam', pl: 'Imię', sv: 'Förnamn', no: 'Fornavn' },
  'Last name': { es: 'Apellidos', fr: 'Nom', de: 'Nachname', ru: 'Фамилия', ar: 'اسم العائلة', nl: 'Achternaam', pl: 'Nazwisko', sv: 'Efternamn', no: 'Etternavn' }
};

// Payment-stage labels from the projects' construction timelines. They recur
// across projects, so they belong in one table rather than in thirty i18n
// overlays -- and they are visible text rather than attributes, which is why
// CHROME_LITERALS above cannot carry them.
//
// Anchored on their own two classes so a short label like "Reservation" can
// never match the same word inside a sentence somewhere else on the page.
const TIMELINE_LABELS = {
  'Reservation': { es: 'Reserva', fr: 'Réservation', de: 'Reservierung', ru: 'Бронирование', ar: 'الحجز', nl: 'Reservering', pl: 'Rezerwacja', sv: 'Reservation', no: 'Reservasjon' },
  'On Private Purchase Contract': { es: 'A la firma del contrato privado', fr: 'À la signature du contrat privé', de: 'Bei Unterzeichnung des privaten Kaufvertrags', ru: 'При подписании частного договора', ar: 'عند توقيع عقد الشراء الخاص', nl: 'Bij ondertekening van het private koopcontract', pl: 'Przy podpisaniu prywatnej umowy kupna', sv: 'Vid undertecknandet av det privata köpekontraktet', no: 'Ved signering av den private kjøpekontrakten' },
  'On Notary Signing': { es: 'A la firma ante notario', fr: 'À la signature chez le notaire', de: 'Bei der notariellen Beurkundung', ru: 'При подписании у нотариуса', ar: 'عند التوقيع لدى الموثّق', nl: 'Bij ondertekening bij de notaris', pl: 'Przy podpisaniu u notariusza', sv: 'Vid undertecknandet hos notarie', no: 'Ved signering hos notarius' },
  'Due on signing': { es: 'Pagadero a la firma', fr: 'Exigible à la signature', de: 'Fällig bei Unterzeichnung', ru: 'К оплате при подписании', ar: 'مستحق عند التوقيع', nl: 'Verschuldigd bij ondertekening', pl: 'Płatne przy podpisaniu', sv: 'Betalas vid undertecknande', no: 'Betales ved signering' },
  'Paid at title deed signing': { es: 'Se paga a la firma de la escritura', fr: 'Payé à la signature de l’acte', de: 'Zahlbar bei der Beurkundung', ru: 'Оплачивается при подписании купчей', ar: 'يُدفع عند توقيع سند الملكية', nl: 'Betaald bij het passeren van de akte', pl: 'Płatne przy akcie notarialnym', sv: 'Betalas vid köpebrevet', no: 'Betales ved skjøtet' },
  'Bank-guaranteed': { es: 'Con garantía bancaria', fr: 'Sous garantie bancaire', de: 'Bankgarantiert', ru: 'Под банковскую гарантию', ar: 'مضمون مصرفياً', nl: 'Met bankgarantie', pl: 'Objęte gwarancją bankową', sv: 'Med bankgaranti', no: 'Med bankgaranti' }
};

function localiseTimelineLabels(html, locale) {
  if (locale === DEFAULT_LOCALE) return html;
  let out = html;
  for (const [english, byLocale] of Object.entries(TIMELINE_LABELS)) {
    const translated = byLocale[locale];
    if (!translated) continue;
    for (const cls of ['timeline-payment-label', 'timeline-payment-note']) {
      out = out.split(`<span class="${cls}">${english}</span>`)
        .join(`<span class="${cls}">${translated}</span>`);
    }
  }
  return out;
}

function localiseChromeTemplates(html, locale) {
  if (locale === DEFAULT_LOCALE) return html;
  let out = html;
  for (const { pattern, byLocale } of CHROME_TEMPLATES) {
    const template = byLocale[locale];
    if (!template) continue;
    out = out.replace(pattern, (whole, name) => {
      const attribute = whole.slice(0, whole.indexOf('='));
      return `${attribute}="${template.replace('{name}', name)}"`;
    });
  }
  for (const [english, byLocale] of Object.entries(CHROME_LITERALS)) {
    const translated = byLocale[locale];
    if (!translated) continue;
    for (const attribute of ['aria-label', 'placeholder', 'title']) {
      out = out.split(`${attribute}="${english}"`).join(`${attribute}="${translated}"`);
    }
  }
  return out;
}

// Card galleries render the same project images on area pages, segment pages
// and the guides index, and those builders read the project's base alt text
// rather than its locale overlay -- so the property pages and developments
// page were translated while every other page type still described the same
// photograph in English. alt text is what a screen reader speaks and what
// image search indexes, so it belongs in the reader's language everywhere or
// nowhere.
let imageAltDictionary = null;

function localiseImageAlts(html, locale) {
  if (locale === DEFAULT_LOCALE) return html;
  if (!imageAltDictionary) {
    imageAltDictionary = JSON.parse(
      fs.readFileSync(path.join(root, 'content', 'i18n', 'image-alts.json'), 'utf8')
    );
  }
  let out = html;
  for (const [english, byLocale] of Object.entries(imageAltDictionary)) {
    const translated = byLocale[locale];
    if (!translated) continue;
    out = out.split(`alt="${english}"`).join(`alt="${translated}"`);
  }
  return out;
}

function localiseGalleryChrome(html, locale) {
  if (locale === DEFAULT_LOCALE) return html;
  let out = html;
  for (const [english, byLocale] of Object.entries(GALLERY_CHROME)) {
    const translated = byLocale[locale];
    if (!translated) continue;
    for (const attribute of ['aria-label', 'title']) {
      out = out.split(`${attribute}="${english}"`).join(`${attribute}="${translated}"`);
    }
  }
  const template = SHOW_IMAGE[locale];
  if (template) {
    out = out.replace(/aria-label="Show image (\d+) of (\d+)"/g, (whole, n, total) =>
      `aria-label="${template.replace('{n}', n).replace('{m}', total)}"`);
  }
  return out;
}

  const locale = localeFromPublicName(publicName);
  // Written as steps rather than a fourteen-deep call chain: which stage
  // received `locale` was impossible to read, and the skip link shipped in
  // English on every locale because of it.
  let out = injectSeo(html, publicName);
  out = applyShareImage(out, publicName);
  out = inheritLocaleRobots(out, publicName);
  out = injectTracking(out);
  out = injectConversion(out);
  out = injectNewsletter(out, locale);
  out = injectShortlist(out);
  out = injectSelect(out);
  out = injectSolea(out);
  out = injectNavInteractions(out);
  out = injectSkipLink(out, locale, publicName);
  out = localiseNavDisclosures(out, locale);
  out = localiseCardLocations(out, locale);
  out = localiseDiscoveryTags(out, locale);
  out = localiseGalleryChrome(out, locale);
  out = localiseChromeTemplates(out, locale);
  out = localiseTimelineLabels(out, locale);
  out = localiseImageAlts(out, locale);
  out = injectSystemStyles(out);
  out = injectGtm(out);
  out = injectConsent(out, locale);
  out = dedupeSchemaIds(out);
  out = ensureOrganisationSchema(out, locale);
  out = clampMetaDescriptions(out);
  out = stampAssetVersions(out);
  out = linkHomesByCanonicalUrl(out);
  const productionHtml = externalizeHomepageController(out, publicName);
  fs.writeFileSync(target, optimizeHtml(productionHtml));
}

// Projects taken offline for now, at the owner's request, and kept for republishing: the record
// lives in content/unpublished/<slug>/, its images stay in assets/liora/projects/<slug>/ but are
// not shipped, and its pages answer a temporary redirect (302) rather than 410. To republish,
// move the folder back to content/liora-projects/ and put the slug back in its area's
// featuredProjects; the redirects and the asset exclusion then drop away on their own.
const UNPUBLISHED = fs.existsSync(path.join(root, 'content/unpublished'))
  ? fs.readdirSync(path.join(root, 'content/unpublished')).filter((s) => fs.existsSync(path.join(root, 'content/unpublished', s, 'project.json')))
  : [];
const UNPUBLISHED_ASSETS = new Set(UNPUBLISHED.map((s) => path.join(root, 'assets/liora/projects', s)));

function copyDirectory(source, target) {
  if (!fs.existsSync(source)) return;
  if (UNPUBLISHED_ASSETS.has(path.resolve(source))) return;

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    if (entry.name.endsWith('.remote.css')) continue;

    const sourcePath = path.join(source, entry.name);
    const targetPath = path.join(target, entry.name);

    if (entry.isDirectory()) {
      copyDirectory(sourcePath, targetPath);
      continue;
    }

    copyFile(sourcePath, targetPath);
  }
}

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

console.log('Building HTML pages...');
for (const file of htmlFiles) {
  writeHtml(path.join(root, file), path.join(dist, file), file);
}

writeHtml(
  path.join(root, 'nueva-living-home.html'),
  path.join(dist, 'index.html'),
  'index.html',
);

console.log('Copying core assets...');
for (const file of assetFiles) {
  console.log(`- ${file}`);
  copyFile(path.join(root, file), path.join(dist, file));
}

console.log('Copying asset directories...');
for (const directory of assetDirectories) {
  console.log(`- ${directory}`);
  copyDirectory(path.join(root, directory), path.join(dist, directory));
}

console.log('Cleaning duplicate artifacts...');
for (const entry of fs.readdirSync(dist, { withFileTypes: true })) {
  if (/\s[23](?:\..*)?$/.test(entry.name)) {
    fs.rmSync(path.join(dist, entry.name), { recursive: true, force: true });
  }
}

console.log('Writing deploy metadata...');
const metadata = `# Nueva Living deploy package

Generated: ${new Date().toISOString()}

For a simple static preview, deploy the contents of this dist folder.

For production lead capture with Marbella CRM, deploy the repository with netlify.toml so Netlify also deploys:
- netlify/functions/nueva-lead.js
- netlify/functions/nueva-track.js

Entry point:
- index.html

Included:
- current live HTML pages
- assets/
- content/

Excluded:
- old preview folders
- handoff zips
- artifacts
- legacy logo previews
- local working notes
`;

fs.writeFileSync(path.join(dist, 'README.md'), metadata);

// ---------------------------------------------------------------------------
// sitemap <lastmod>
//
// This used to stamp today's date onto all ~510 URLs on every single build,
// which tells Google that the entire site changed every time we deploy. That
// is not a signal -- it is noise, and Google's documented response to a
// lastmod it cannot trust is to stop reading lastmod for the site entirely.
//
// Instead each URL keeps its own date, moved only when that page's content
// actually changed. We hash the built page and compare against a manifest
// committed alongside the content, so the date survives across builds and
// across machines (Netlify builds from the same commit, computes the same
// hashes, and therefore emits the same dates).
//
// The hash deliberately strips `?v=<assethash>` cache-busting query strings
// first: bumping the shared stylesheet rewrites that token on every page, and
// a CSS tweak is not a content change to 510 documents.
//
// It strips the inlined shared stylesheets for the same reason, and that one
// matters more: this file inlines three of them into every page as
// `<style data-nueva-fonts>`, `data-nueva-consent` and `data-nueva-system`,
// which is 50 KB of the 94 KB of an average page. Stripping the `?v=` token
// bought nothing while the stylesheet's own bytes sat in the document -- any
// edit to the design system moved all 860 dates at once, and the manifest had
// collapsed to a single date for every URL, which is the exact signal the
// paragraph above says not to send. Adding two @font-face blocks for Polish
// is what made it visible. A page's own inline <style>, which carries no
// data-nueva- marker, stays in the hash: that is the page's content.
// ---------------------------------------------------------------------------
const buildDate = new Date().toISOString().slice(0, 10);
const lastmodManifestPath = path.join(root, 'content', 'sitemap-lastmod.json');

let lastmodManifest = {};
try {
  lastmodManifest = JSON.parse(fs.readFileSync(lastmodManifestPath, 'utf8'));
} catch {
  lastmodManifest = {};
}
const nextLastmodManifest = {};

function pageContentHash(distRelPath) {
  const abs = path.join(dist, distRelPath);
  let html;
  try {
    html = fs.readFileSync(abs, 'utf8');
  } catch {
    return null;
  }
  return createHash('sha256')
    .update(html
      .replace(/\?v=[A-Za-z0-9]+/g, '')
      .replace(/<style data-nueva-[^>]*>[\s\S]*?<\/style>/g, '')
      // The guide byline and the Article's dateModified are written *from*
      // this hash, so they cannot be part of it -- otherwise stamping the date
      // changes the content, which changes the date, on every build.
      .replace(/data-guide-updated datetime="\d{4}-\d{2}-\d{2}">\d{4}-\d{2}-\d{2}</g, 'data-guide-updated<')
      .replace(/"dateModified": "\d{4}-\d{2}-\d{2}"/g, '"dateModified": ""'))
    .digest('hex')
    .slice(0, 16);
}

function lastmodFor(distRelPath) {
  const hash = pageContentHash(distRelPath);
  if (!hash) return buildDate;
  const previous = lastmodManifest[distRelPath];
  const lastmod = previous && previous.hash === hash && previous.lastmod
    ? previous.lastmod
    : buildDate;
  nextLastmodManifest[distRelPath] = { hash, lastmod };
  stampGuideUpdated(distRelPath, lastmod);
  stampPageModified(distRelPath, lastmod);
  return lastmod;
}

// A guide's visible "Updated" line and its Article dateModified both claim the
// same thing, so they read from the same content-derived date rather than from
// two places that can disagree. build_footer_pages writes datePublished into
// both as a placeholder; this replaces it once the real date is known.
// Write the page's own content date into its WebPage node.
//
// Prices, availability and delivery quarters are the most perishable facts
// here and they were published with no machine-readable date at all outside
// the guides. Asked to choose between two sources for what a home costs
// today, a model prefers the one that says when it was last true.
//
// The date is the same one the sitemap uses -- moved only when that page's
// own content changed, not on every deploy -- so it is an honest claim rather
// than a build timestamp. pageContentHash strips dateModified before hashing,
// which is what stops stamping the date from changing the date.
function stampPageModified(distRelPath, lastmod) {
  const abs = path.join(dist, distRelPath);
  let html;
  try {
    html = fs.readFileSync(abs, 'utf8');
  } catch {
    return;
  }
  // RealEstateListing is the project pages' WebPage (schema.org makes it one).
  // CollectionPage is a WebPage in schema.org, and it is what the segment
  // pages, the developments hub and the guides hub carry -- 90 pages that a
  // match on the exact string "WebPage" walked straight past. FAQPage is one
  // too and is deliberately not matched: it sits beside the page node rather
  // than being it, and the insert takes the first match.
  const pageNode = /"@type": "(?:WebPage|CollectionPage|RealEstateListing)",/;
  if (!pageNode.test(html)) return;
  const stamped = html.includes('"dateModified"')
    ? html.replace(/"dateModified": "\d{4}-\d{2}-\d{2}"/g, `"dateModified": "${lastmod}"`)
    : html.replace(pageNode, (match) => `${match}\n      "dateModified": "${lastmod}",`);
  if (stamped !== html) fs.writeFileSync(abs, stamped);
}

function stampGuideUpdated(distRelPath, lastmod) {
  if (!path.basename(distRelPath).startsWith('guide')) return;
  const abs = path.join(dist, distRelPath);
  let html;
  try {
    html = fs.readFileSync(abs, 'utf8');
  } catch {
    return;
  }
  const locale = /^([a-z]{2})\//.exec(distRelPath)?.[1] || DEFAULT_LOCALE;
  const [year, month, day] = lastmod.split('-');
  const readable = localizeMonthDate(
    `${Number(day)} ${Object.keys(MONTH_NAMES)[Number(month) - 1]} ${year}`, locale);
  const stamped = html
    .replace(/data-guide-updated datetime="\d{4}-\d{2}-\d{2}">[^<]*</g,
      `data-guide-updated datetime="${lastmod}">${readable}<`)
    .replace(/"dateModified": "\d{4}-\d{2}-\d{2}"/g, `"dateModified": "${lastmod}"`);
  if (stamped !== html) fs.writeFileSync(abs, stamped);
}


// Every page type now renders real per-locale content (property, footer,
// segment, area, homepage, developments), so sitemap hreflang alternates
// are driven purely by what exists on disk with a locale prefix -- we
// still never advertise a URL that wasn't actually generated.
const localizedOutputs = new Set(
  Object.keys(pageMeta).flatMap((englishFile) => nonDefaultLocales
    .map((locale) => localizedPath(englishFile === 'index.html' ? 'index.html' : englishFile, locale.code))
    .filter((file) => fs.existsSync(path.join(root, file))))
);

function englishHref(englishFile) {
  return englishFile === 'index.html' ? `${siteUrl}/` : `${siteUrl}/${englishFile}`;
}

function localeHref(englishFile, locale) {
  const prefix = locale.urlPrefix ? `${locale.urlPrefix}/` : '';
  return englishFile === 'index.html' ? `${siteUrl}/${prefix}` : `${siteUrl}/${prefix}${englishFile}`;
}

function hreflangAlternatesXml(englishFile) {
  const entries = [`    <xhtml:link rel="alternate" hreflang="en" href="${englishHref(englishFile)}"/>`];
  for (const locale of nonDefaultLocales) {
    const localizedFile = localizedPath(englishFile, locale.code);
    if (!localizedOutputs.has(localizedFile)) continue;
    entries.push(`    <xhtml:link rel="alternate" hreflang="${locale.hreflang}" href="${localeHref(englishFile, locale)}"/>`);
  }
  entries.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${englishHref(englishFile)}"/>`);
  return entries.length > 2 ? `\n${entries.join('\n')}` : '';
}

const sitemapEntries = Object.entries(pageMeta)
  .filter(([, meta]) => meta.robots !== 'noindex,follow')
  .map(([file, meta]) => {
    const priority = file === 'index.html' ? '1.0' : file === 'developments.html' ? '0.9' : file.startsWith('property-') ? '0.85' : file.startsWith('new-build-') ? '0.8' : '0.7';
    return [
      '  <url>',
      `<loc>${siteUrl}${meta.path}</loc>`,
      `<lastmod>${lastmodFor(file === 'index.html' ? 'index.html' : file)}</lastmod>`,
      '<changefreq>weekly</changefreq>',
      `<priority>${priority}</priority>${hreflangAlternatesXml(file)}`,
      '</url>'
    ].join('');
  })
  .join('\n');

// Reciprocal entries for each locale variant of every indexed page, each
// pointing its own hreflang set back at English + its siblings, per
// standard reciprocal-hreflang requirements.
const localeSitemapEntries = Object.entries(pageMeta)
  .filter(([, meta]) => meta.robots !== 'noindex,follow')
  .flatMap(([englishFile]) => nonDefaultLocales
    .map((locale) => {
      const file = localizedPath(englishFile, locale.code);
      if (!localizedOutputs.has(file)) return null;
      const alternates = [`    <xhtml:link rel="alternate" hreflang="en" href="${englishHref(englishFile)}"/>`];
      for (const other of nonDefaultLocales) {
        const otherFile = localizedPath(englishFile, other.code);
        if (!localizedOutputs.has(otherFile)) continue;
        alternates.push(`    <xhtml:link rel="alternate" hreflang="${other.hreflang}" href="${localeHref(englishFile, other)}"/>`);
      }
      alternates.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${englishHref(englishFile)}"/>`);
      const priority = englishFile === 'index.html' ? '0.9' : englishFile.startsWith('property-') || englishFile === 'developments.html' ? '0.8' : '0.6';
      return [
        '  <url>',
        `<loc>${localeHref(englishFile, locale)}</loc>`,
        `<lastmod>${lastmodFor(file)}</lastmod>`,
        '<changefreq>weekly</changefreq>',
        `<priority>${priority}</priority>\n${alternates.join('\n')}`,
        '</url>'
      ].join('');
    })
    .filter(Boolean))
  .join('\n');

fs.writeFileSync(
  path.join(dist, 'sitemap.xml'),
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    sitemapEntries,
    localeSitemapEntries,
    '</urlset>',
    ''
  ].join('\n')
);

// Persist the per-URL dates. Committing this file is what makes the dates
// stable: a build from the same commit recomputes the same hashes and so
// re-emits the same lastmod values instead of resetting them to today.
fs.writeFileSync(
  lastmodManifestPath,
  `${JSON.stringify(Object.fromEntries(Object.entries(nextLastmodManifest).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`
);

// Browsers request /favicon.ico on their own, whatever the <link> tags say,
// and bookmarks and some readers use nothing else. Without it every visit
// asked for a file that did not exist and got the 71 KB custom 404 back.
fs.copyFileSync(path.join(root, 'assets/liora/favicon.ico'), path.join(dist, 'favicon.ico'));

// OpenAI's plugin directory proves we own the MCP's domain by fetching this token from the
// origin root (platform.openai.com > Plugins > Nueva Living > MCPs > Domain verification).
// The token is not a secret: it only says that this domain belongs to that OpenAI organisation.
fs.mkdirSync(path.join(dist, '.well-known'), { recursive: true });
fs.writeFileSync(path.join(dist, '.well-known/openai-apps-challenge'), 'jONrIUQIT9tkvhyZrIAwxIHkXw6mdFhYjixlJ49HWpI');

// The official MCP Registry (registry.modelcontextprotocol.io) proves we own nuevaliving.com before
// it lists com.nuevaliving/developments: `mcp-publisher login http` signs with an Ed25519 private key
// and the registry checks the signature against the public key it fetches from this file. Only the
// public key is here (infra/mcp-registry/); the private key never enters the repo. See that README.
fs.copyFileSync(path.join(root, 'infra/mcp-registry/mcp-registry-auth'), path.join(dist, '.well-known/mcp-registry-auth'));

// Assistants and answer engines: explicit robots groups, llms.txt / llms-full.txt from
// the public catalogue and each project's public description, and the IndexNow key file.
{
  const catalogue = JSON.parse(fs.readFileSync(path.join(root, 'assets/liora/data/projects-catalog.json'), 'utf8'));
  const areaList = JSON.parse(fs.readFileSync(path.join(root, 'content/nueva-areas.json'), 'utf8'));
  const described = catalogue.map((project) => {
    const file = path.join(root, 'content/liora-projects', project.slug, 'project.json');
    const description = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).description : '';
    return { ...project, description };
  });
  const { llms, full } = buildLlms({ siteUrl, dist, projects: described, areas: areaList });
  fs.writeFileSync(path.join(dist, 'robots.txt'), robotsTxt(siteUrl));
  fs.writeFileSync(path.join(dist, 'llms.txt'), llms);
  fs.writeFileSync(path.join(dist, 'llms-full.txt'), full);
  fs.writeFileSync(path.join(dist, `${INDEXNOW_KEY}.txt`), `${INDEXNOW_KEY}\n`);
  // On a Netlify production build only: the URLs this deploy changes, for the IndexNow ping that
  // netlify/functions/deploy-succeeded.js sends once it is live. Never throws.
  await prepareIndexNow({ root, dist });
}

const legacyRedirects = [
  '/liora-approach.html /why-nueva.html 301',
  '/approach.html /why-nueva.html 301',
  '/liora-developments.html /developments.html 301',
  '/liora-areas.html /areas.html 301',
  '/liora-advisory.html /advisory.html 301',
  '/liora-about.html /about.html 301',
  '/liora-access.html /contact.html 301',
  '/liora-privacy-policy.html /privacy-policy.html 301',
  '/liora-legal-notice.html /legal-notice.html 301',
  '/liora-cookie-policy.html /cookie-policy.html 301',
  // Published as carvajal-wellness-residences from the dossier's "Carvajal
  // beach 5 min". The owner's own map pin puts the site at El Higueron,
  // four kilometres inland, so the slug moved with the name.
  '/property-carvajal-wellness-residences.html /property-higueron-wellness-residences.html 301',
  // Published as altos-de-marbella from a dossier that placed the scheme in
  // Marbella East. The owner's own portal and info sheet both put it in
  // Benahavis, so the slug moved with the name. Unlike the rename above,
  // the locale copies are redirected too -- all ten were live and indexed.
  '/property-altos-de-marbella.html /property-benahavis-ridge-residences.html 301',
  '/ar/property-altos-de-marbella.html /ar/property-benahavis-ridge-residences.html 301',
  '/de/property-altos-de-marbella.html /de/property-benahavis-ridge-residences.html 301',
  '/es/property-altos-de-marbella.html /es/property-benahavis-ridge-residences.html 301',
  '/fr/property-altos-de-marbella.html /fr/property-benahavis-ridge-residences.html 301',
  '/nl/property-altos-de-marbella.html /nl/property-benahavis-ridge-residences.html 301',
  '/no/property-altos-de-marbella.html /no/property-benahavis-ridge-residences.html 301',
  '/pl/property-altos-de-marbella.html /pl/property-benahavis-ridge-residences.html 301',
  '/ru/property-altos-de-marbella.html /ru/property-benahavis-ridge-residences.html 301',
  '/sv/property-altos-de-marbella.html /sv/property-benahavis-ridge-residences.html 301',
  // Published as nueva-andalucia-villa-collection with the developer and the interior
  // designer kept anonymous. The owner now holds the developer's permission to publish
  // the project under its own name, Ocho de Oro. All ten language copies were indexed, so
  // every one of them is redirected (the old generated pages are deleted from the repo:
  // a static file would win over these rules).
  '/property-nueva-andalucia-villa-collection.html /property-ocho-de-oro.html 301',
  '/es/property-nueva-andalucia-villa-collection.html /es/property-ocho-de-oro.html 301',
  '/fr/property-nueva-andalucia-villa-collection.html /fr/property-ocho-de-oro.html 301',
  '/de/property-nueva-andalucia-villa-collection.html /de/property-ocho-de-oro.html 301',
  '/ru/property-nueva-andalucia-villa-collection.html /ru/property-ocho-de-oro.html 301',
  '/ar/property-nueva-andalucia-villa-collection.html /ar/property-ocho-de-oro.html 301',
  '/nl/property-nueva-andalucia-villa-collection.html /nl/property-ocho-de-oro.html 301',
  '/pl/property-nueva-andalucia-villa-collection.html /pl/property-ocho-de-oro.html 301',
  '/no/property-nueva-andalucia-villa-collection.html /no/property-ocho-de-oro.html 301',
  '/sv/property-nueva-andalucia-villa-collection.html /sv/property-ocho-de-oro.html 301',
  // Published as golden-mile-duplex-residences with the developer and the furnishing house
  // kept anonymous. The owner now holds the developer's permission to publish the project under
  // its own name, AÍDA, furnished by Bentley Home. All ten language copies were indexed, so every
  // one of them is redirected (the old generated pages are deleted from the repo: a static file
  // would win over these rules).
  '/property-golden-mile-duplex-residences.html /property-aida.html 301',
  '/es/property-golden-mile-duplex-residences.html /es/property-aida.html 301',
  '/fr/property-golden-mile-duplex-residences.html /fr/property-aida.html 301',
  '/de/property-golden-mile-duplex-residences.html /de/property-aida.html 301',
  '/ru/property-golden-mile-duplex-residences.html /ru/property-aida.html 301',
  '/ar/property-golden-mile-duplex-residences.html /ar/property-aida.html 301',
  '/nl/property-golden-mile-duplex-residences.html /nl/property-aida.html 301',
  '/pl/property-golden-mile-duplex-residences.html /pl/property-aida.html 301',
  '/no/property-golden-mile-duplex-residences.html /no/property-aida.html 301',
  '/sv/property-golden-mile-duplex-residences.html /sv/property-aida.html 301',
  // Pilot: seven projects published under their own names, and moved to a link that carries
  // it. The owner decided the real name serves search and the buyer better than an invented
  // one (crm.namePublic). All ten language copies were indexed, so every one is redirected;
  // the old generated pages are deleted from the repo, because a static file would win over
  // these rules. The project's images moved with it, so the old image folder redirects too,
  // for anything that still links to a picture (ads, e-mail, a shared preview).
  '/property-azahar-residences.html /property-zenith-estepona.html 301',
  '/ar/property-azahar-residences.html /ar/property-zenith-estepona.html 301',
  '/de/property-azahar-residences.html /de/property-zenith-estepona.html 301',
  '/es/property-azahar-residences.html /es/property-zenith-estepona.html 301',
  '/fr/property-azahar-residences.html /fr/property-zenith-estepona.html 301',
  '/nl/property-azahar-residences.html /nl/property-zenith-estepona.html 301',
  '/no/property-azahar-residences.html /no/property-zenith-estepona.html 301',
  '/pl/property-azahar-residences.html /pl/property-zenith-estepona.html 301',
  '/ru/property-azahar-residences.html /ru/property-zenith-estepona.html 301',
  '/sv/property-azahar-residences.html /sv/property-zenith-estepona.html 301',
  '/property-mirador-las-mesas.html /property-maralto-estepona.html 301',
  '/ar/property-mirador-las-mesas.html /ar/property-maralto-estepona.html 301',
  '/de/property-mirador-las-mesas.html /de/property-maralto-estepona.html 301',
  '/es/property-mirador-las-mesas.html /es/property-maralto-estepona.html 301',
  '/fr/property-mirador-las-mesas.html /fr/property-maralto-estepona.html 301',
  '/nl/property-mirador-las-mesas.html /nl/property-maralto-estepona.html 301',
  '/no/property-mirador-las-mesas.html /no/property-maralto-estepona.html 301',
  '/pl/property-mirador-las-mesas.html /pl/property-maralto-estepona.html 301',
  '/ru/property-mirador-las-mesas.html /ru/property-maralto-estepona.html 301',
  '/sv/property-mirador-las-mesas.html /sv/property-maralto-estepona.html 301',
  '/property-new-golden-mile-residences.html /property-omnia-estepona.html 301',
  '/ar/property-new-golden-mile-residences.html /ar/property-omnia-estepona.html 301',
  '/de/property-new-golden-mile-residences.html /de/property-omnia-estepona.html 301',
  '/es/property-new-golden-mile-residences.html /es/property-omnia-estepona.html 301',
  '/fr/property-new-golden-mile-residences.html /fr/property-omnia-estepona.html 301',
  '/nl/property-new-golden-mile-residences.html /nl/property-omnia-estepona.html 301',
  '/no/property-new-golden-mile-residences.html /no/property-omnia-estepona.html 301',
  '/pl/property-new-golden-mile-residences.html /pl/property-omnia-estepona.html 301',
  '/ru/property-new-golden-mile-residences.html /ru/property-omnia-estepona.html 301',
  '/sv/property-new-golden-mile-residences.html /sv/property-omnia-estepona.html 301',
  '/property-la-quinta-summit-residences-villas.html /property-the-sky-marbella.html 301',
  '/ar/property-la-quinta-summit-residences-villas.html /ar/property-the-sky-marbella.html 301',
  '/de/property-la-quinta-summit-residences-villas.html /de/property-the-sky-marbella.html 301',
  '/es/property-la-quinta-summit-residences-villas.html /es/property-the-sky-marbella.html 301',
  '/fr/property-la-quinta-summit-residences-villas.html /fr/property-the-sky-marbella.html 301',
  '/nl/property-la-quinta-summit-residences-villas.html /nl/property-the-sky-marbella.html 301',
  '/no/property-la-quinta-summit-residences-villas.html /no/property-the-sky-marbella.html 301',
  '/pl/property-la-quinta-summit-residences-villas.html /pl/property-the-sky-marbella.html 301',
  '/ru/property-la-quinta-summit-residences-villas.html /ru/property-the-sky-marbella.html 301',
  '/sv/property-la-quinta-summit-residences-villas.html /sv/property-the-sky-marbella.html 301',
  '/property-paraiso-spa-residences.html /property-naya-residences.html 301',
  '/ar/property-paraiso-spa-residences.html /ar/property-naya-residences.html 301',
  '/de/property-paraiso-spa-residences.html /de/property-naya-residences.html 301',
  '/es/property-paraiso-spa-residences.html /es/property-naya-residences.html 301',
  '/fr/property-paraiso-spa-residences.html /fr/property-naya-residences.html 301',
  '/nl/property-paraiso-spa-residences.html /nl/property-naya-residences.html 301',
  '/no/property-paraiso-spa-residences.html /no/property-naya-residences.html 301',
  '/pl/property-paraiso-spa-residences.html /pl/property-naya-residences.html 301',
  '/ru/property-paraiso-spa-residences.html /ru/property-naya-residences.html 301',
  '/sv/property-paraiso-spa-residences.html /sv/property-naya-residences.html 301',
  '/property-brezo-residences.html /property-vitta-marina.html 301',
  '/ar/property-brezo-residences.html /ar/property-vitta-marina.html 301',
  '/de/property-brezo-residences.html /de/property-vitta-marina.html 301',
  '/es/property-brezo-residences.html /es/property-vitta-marina.html 301',
  '/fr/property-brezo-residences.html /fr/property-vitta-marina.html 301',
  '/nl/property-brezo-residences.html /nl/property-vitta-marina.html 301',
  '/no/property-brezo-residences.html /no/property-vitta-marina.html 301',
  '/pl/property-brezo-residences.html /pl/property-vitta-marina.html 301',
  '/ru/property-brezo-residences.html /ru/property-vitta-marina.html 301',
  '/sv/property-brezo-residences.html /sv/property-vitta-marina.html 301',
  '/property-los-olivos-residences.html /property-aloha-forest.html 301',
  '/ar/property-los-olivos-residences.html /ar/property-aloha-forest.html 301',
  '/de/property-los-olivos-residences.html /de/property-aloha-forest.html 301',
  '/es/property-los-olivos-residences.html /es/property-aloha-forest.html 301',
  '/fr/property-los-olivos-residences.html /fr/property-aloha-forest.html 301',
  '/nl/property-los-olivos-residences.html /nl/property-aloha-forest.html 301',
  '/no/property-los-olivos-residences.html /no/property-aloha-forest.html 301',
  '/pl/property-los-olivos-residences.html /pl/property-aloha-forest.html 301',
  '/ru/property-los-olivos-residences.html /ru/property-aloha-forest.html 301',
  '/sv/property-los-olivos-residences.html /sv/property-aloha-forest.html 301',
  '/assets/liora/projects/azahar-residences/* /assets/liora/projects/zenith-estepona/:splat 301',
  '/assets/liora/projects/mirador-las-mesas/* /assets/liora/projects/maralto-estepona/:splat 301',
  '/assets/liora/projects/new-golden-mile-residences/* /assets/liora/projects/omnia-estepona/:splat 301',
  '/assets/liora/projects/la-quinta-summit-residences-villas/* /assets/liora/projects/the-sky-marbella/:splat 301',
  '/assets/liora/projects/paraiso-spa-residences/* /assets/liora/projects/naya-residences/:splat 301',
  '/assets/liora/projects/brezo-residences/* /assets/liora/projects/vitta-marina/:splat 301',
  '/assets/liora/projects/los-olivos-residences/* /assets/liora/projects/aloha-forest/:splat 301',
  // Higueron Garden Villas renamed Higueron Garden Townhouses: the houses are townhouses, not villas.
  // All ten language copies and the image folder redirect, as in the pilot above; the old pages are deleted.
  '/property-higueron-garden-villas.html /property-higueron-garden-townhouses.html 301',
  '/ar/property-higueron-garden-villas.html /ar/property-higueron-garden-townhouses.html 301',
  '/de/property-higueron-garden-villas.html /de/property-higueron-garden-townhouses.html 301',
  '/es/property-higueron-garden-villas.html /es/property-higueron-garden-townhouses.html 301',
  '/fr/property-higueron-garden-villas.html /fr/property-higueron-garden-townhouses.html 301',
  '/nl/property-higueron-garden-villas.html /nl/property-higueron-garden-townhouses.html 301',
  '/no/property-higueron-garden-villas.html /no/property-higueron-garden-townhouses.html 301',
  '/pl/property-higueron-garden-villas.html /pl/property-higueron-garden-townhouses.html 301',
  '/ru/property-higueron-garden-villas.html /ru/property-higueron-garden-townhouses.html 301',
  '/sv/property-higueron-garden-villas.html /sv/property-higueron-garden-townhouses.html 301',
  '/assets/liora/projects/higueron-garden-villas/* /assets/liora/projects/higueron-garden-townhouses/:splat 301',
  // Altamar Residences renamed Arrebol Residences (2026-11-18): another development already trades as
  // Altamar Residences. The page was live for one day; all ten copies and the image folder redirect.
  '/property-altamar-residences.html /property-arrebol-residences.html 301',
  '/ar/property-altamar-residences.html /ar/property-arrebol-residences.html 301',
  '/de/property-altamar-residences.html /de/property-arrebol-residences.html 301',
  '/es/property-altamar-residences.html /es/property-arrebol-residences.html 301',
  '/fr/property-altamar-residences.html /fr/property-arrebol-residences.html 301',
  '/nl/property-altamar-residences.html /nl/property-arrebol-residences.html 301',
  '/no/property-altamar-residences.html /no/property-arrebol-residences.html 301',
  '/pl/property-altamar-residences.html /pl/property-arrebol-residences.html 301',
  '/ru/property-altamar-residences.html /ru/property-arrebol-residences.html 301',
  '/sv/property-altamar-residences.html /sv/property-arrebol-residences.html 301',
  '/assets/liora/projects/altamar-residences/* /assets/liora/projects/arrebol-residences/:splat 301',
  // Three placeholder projects from the first build, removed when only real
  // developments were kept. Google still holds them as 404s; a 410 says they
  // are gone on purpose, which it drops from the index faster than a 404.
  // They are not redirected to a development: nothing replaced them, and a
  // redirect to an unrelated page is read as a soft 404 anyway.
  '/property-benahavis-view-villas.html /404.html 410',
  '/property-golden-coast-residences.html /404.html 410',
  '/property-nueva-andalucia-suites.html /404.html 410',
  '/property-benahavis-view-villas /404.html 410',
  '/property-golden-coast-residences /404.html 410',
  '/property-nueva-andalucia-suites /404.html 410',
  // La Morelia de Marbella was removed at the owner's request. Nothing replaced
  // it, so it answers 410 in every language rather than redirecting.
  '/property-la-morelia-de-marbella.html /404.html 410',
  '/property-la-morelia-de-marbella /404.html 410',
  '/es/property-la-morelia-de-marbella.html /404.html 410',
  '/es/property-la-morelia-de-marbella /404.html 410',
  '/fr/property-la-morelia-de-marbella.html /404.html 410',
  '/fr/property-la-morelia-de-marbella /404.html 410',
  '/de/property-la-morelia-de-marbella.html /404.html 410',
  '/de/property-la-morelia-de-marbella /404.html 410',
  '/ru/property-la-morelia-de-marbella.html /404.html 410',
  '/ru/property-la-morelia-de-marbella /404.html 410',
  '/ar/property-la-morelia-de-marbella.html /404.html 410',
  '/ar/property-la-morelia-de-marbella /404.html 410',
  '/nl/property-la-morelia-de-marbella.html /404.html 410',
  '/nl/property-la-morelia-de-marbella /404.html 410',
  '/pl/property-la-morelia-de-marbella.html /404.html 410',
  '/pl/property-la-morelia-de-marbella /404.html 410',
  '/no/property-la-morelia-de-marbella.html /404.html 410',
  '/no/property-la-morelia-de-marbella /404.html 410',
  '/sv/property-la-morelia-de-marbella.html /404.html 410',
  '/sv/property-la-morelia-de-marbella /404.html 410',
  // Sotavento Residences was removed when the project was cancelled before it was built.
  // Nothing replaced it, so it answers 410 in every language, as La Morelia does above.
  '/property-sotavento-residences.html /404.html 410',
  '/property-sotavento-residences /404.html 410',
  '/es/property-sotavento-residences.html /404.html 410',
  '/es/property-sotavento-residences /404.html 410',
  '/fr/property-sotavento-residences.html /404.html 410',
  '/fr/property-sotavento-residences /404.html 410',
  '/de/property-sotavento-residences.html /404.html 410',
  '/de/property-sotavento-residences /404.html 410',
  '/ru/property-sotavento-residences.html /404.html 410',
  '/ru/property-sotavento-residences /404.html 410',
  '/ar/property-sotavento-residences.html /404.html 410',
  '/ar/property-sotavento-residences /404.html 410',
  '/nl/property-sotavento-residences.html /404.html 410',
  '/nl/property-sotavento-residences /404.html 410',
  '/pl/property-sotavento-residences.html /404.html 410',
  '/pl/property-sotavento-residences /404.html 410',
  '/no/property-sotavento-residences.html /404.html 410',
  '/no/property-sotavento-residences /404.html 410',
  '/sv/property-sotavento-residences.html /404.html 410',
  '/sv/property-sotavento-residences /404.html 410',
  '/assets/liora/projects/sotavento-residences/* /404.html 410',
  // An early placeholder slug Google still holds as a 404: gone, not renamed.
  '/property-solenne-benahavis.html /404.html 410',
  '/property-solenne-benahavis /404.html 410',
  // Search Console (Nov 2026) found /nb/privacy-policy.html: "nb" is Norwegian Bokmål, which this site
  // publishes under /no/. Any /nb/ address goes to the same page under /no/.
  '/nb/* /no/:splat 301',
  // Guadalobon plans of three homes that were sold (6f2ce6ad9): gone on purpose, not moved.
  '/assets/liora/projects/guadalobon-beach-residences/floorplans/unit-an-12a-floorplans.pdf /404.html 410',
  '/assets/liora/projects/guadalobon-beach-residences/floorplans/unit-an-13c-floorplans.pdf /404.html 410',
  '/assets/liora/projects/guadalobon-beach-residences/floorplans/unit-an-22a-floorplans.pdf /404.html 410',
];


// One URL per page.
//
// Netlify serves /about as well as /about.html, both 200, no redirect -- so
// every page had two live URLs and Google indexed a mix of the two forms:
// /about.html alongside /ru/about and /es/area-estepona. The canonical tag
// resolved them correctly, which is why 207 pages sat in "alternate page with
// proper canonical tag": Google doing the right thing with a duplicate that
// should not have existed, and spending crawl on it.
//
// The site's own signals -- canonical, sitemap and 6,801 internal links --
// all say .html, so that is the form that survives. Rules are written out one
// per page rather than as a wildcard: a wildcard here would also catch asset
// paths and the locale directories, and this file is generated anyway.
//
// Homepages are the exception in the other direction: they are canonical at
// their directory, so /sv/index.html folds into /sv/.
// A renamed page's old URL answered 301 only with .html; the same URL without the
// extension, which Google had also found (/es/property-altos-de-marbella), fell
// through to the 404. Every legacy 301 gets its extensionless twin.
const legacyExtensionless = legacyRedirects
  .filter((rule) => /^\S+\.html\s+\S+\s+301$/.test(rule.trim()))
  .map((rule) => {
    const [from, to, code] = rule.trim().split(/\s+/);
    return `${from.slice(0, -'.html'.length)} ${to} ${code}!`;
  })
  .filter((rule) => !legacyRedirects.includes(rule));
const extensionlessRedirects = [];
{
  const walkHtml = (dir, prefix = '') => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (entry.name === 'assets') continue;
        walkHtml(path.join(dir, entry.name), `${prefix}${entry.name}/`);
      } else if (entry.name.endsWith('.html')) {
        const withExt = `/${prefix}${entry.name}`;
        if (entry.name === 'index.html') {
          // 301! -- the trailing bang forces the redirect. Without it Netlify
          // serves the file, because a static file wins over a redirect rule,
          // and these ten rules would have shipped doing nothing at all.
          extensionlessRedirects.push(`${withExt} /${prefix} 301!`);
        } else {
          // Forced, like the homepage rules. Netlify's Pretty URLs resolution
          // answers /about from /about.html before an unforced rule is
          // consulted -- measured against the live site, where the forced
          // /sv/index.html rule redirected and the unforced /about did not.
          extensionlessRedirects.push(`${withExt.slice(0, -'.html'.length)} ${withExt} 301!`);
        }
      }
    }
  };
  walkHtml(dist);
}

// Locale-scoped 404s before the global catch-all, so a missing /es/...
// URL gets the Spanish 404 page rather than the English one.
const locale404Redirects = nonDefaultLocales
  .filter((locale) => fs.existsSync(path.join(root, locale.urlPrefix, '404.html')))
  .map((locale) => `/${locale.urlPrefix}/* /${locale.urlPrefix}/404.html 404`);
// Function routes lead, because this file ends in a catch-all and Netlify
// processes _redirects before netlify.toml. A route declared only in
// netlify.toml is therefore unreachable: the 404 rule below answers it first.
// /unsubscribe shipped that way and 404'd in production while the deploy
// itself was green -- audit_site_consistency now fails on the repeat.
const functionRedirects = [
  '/unsubscribe /.netlify/functions/nueva-unsubscribe 200',
  // The assistant connector. A rewrite, not a redirect: MCP clients POST, and not all of them
  // follow a redirect with the body intact.
  '/mcp /.netlify/functions/nueva-mcp 200!',
];
// Unpublished for now (see UNPUBLISHED): a temporary redirect to the developments page in the
// same language, so search engines keep the address for when it comes back.
const unpublishedRedirects = UNPUBLISHED.flatMap((slug) => ['', ...nonDefaultLocales.map((l) => `/${l.urlPrefix}`)]
  .flatMap((pre) => [`${pre}/property-${slug}.html ${pre}/developments.html 302`, `${pre}/property-${slug} ${pre}/developments.html 302`]));
fs.writeFileSync(path.join(dist, '_redirects'),
  `${functionRedirects.join('\n')}\n`
  + (unpublishedRedirects.length ? `${unpublishedRedirects.join('\n')}\n` : '')
  + `${legacyRedirects.join('\n')}\n${legacyExtensionless.join('\n')}\n${extensionlessRedirects.join('\n')}\n`
  + `${locale404Redirects.join('\n')}\n/* /404.html 404\n`);

fs.writeFileSync(path.join(dist, '_headers'), `/*.html
  Cache-Control: public, max-age=0, must-revalidate

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/sitemap.xml
  Cache-Control: public, max-age=3600

/robots.txt
  Cache-Control: public, max-age=3600

/llms.txt
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=3600

/llms-full.txt
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=3600

/favicon.ico
  Cache-Control: public, max-age=86400

/.well-known/mcp-registry-auth
  Content-Type: text/plain; charset=utf-8
`);

console.log(`Created clean deploy folder: ${dist}`);

// The listing card is shared by every grid on the site and has broken
// silently more than once -- markup fine, stacking wrong, nothing visible in
// a screenshot. Verify the built output before anyone deploys it. A failure
// exits non-zero, so a broken card stops the build rather than shipping.
await import('./verify_cards.mjs');

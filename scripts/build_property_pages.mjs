import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { amenityIcon } from './lib/amenity_icons.mjs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import propertySync from '../lib/nueva-property-sync.cjs';
import {
  LOCALES,
  DEFAULT_LOCALE,
  localeMeta,
  isRtl,
  t,
  localizeProject,
  hasString,
  localizedPath,
  hreflangLinks,
  rootPrefix,
  baseHrefTag,
  qualifyFragmentLinks,
  renderLanguageSwitcher,
  renderGuidesMenu,
  renderAreasMenu,
  guidesMobileLinks,
  renderDrawerActions,
  LANG_SWITCHER_SCRIPT, stringLocaleGaps } from './lib/i18n.mjs';
import { projectAreaRule } from './lib/project_area.mjs';
import { localizeMonthDate } from './lib/dates.mjs';
import { renderFooter } from './lib/site_footer.mjs';
import { UNIT_FLOORS } from './lib/unit_floor_translations.mjs';
import { FLOOR_PARTS, FLOOR_PREFIXES } from './lib/unit_floor_parts.mjs';
import { renderUnifiedCard } from './lib/project_card.mjs';
import { PRICE_FORMAT } from './lib/prices.mjs';
import { realEstateAgentSchema, organizationId } from './lib/brand.mjs';
import { buildMcpCatalog } from './lib/mcp_catalog.mjs';
import { projectSizes } from './lib/unit_size.mjs';
// The homepage and developments grids are rendered in English and then
// localized by find/replace entry tables, so the card resolves its strings
// against English here and card_chrome_translations.mjs swaps them later.
const enT = (key, vars) => t(key, 'en', vars);
import { renderProjectCardGallery } from './lib/card_gallery.mjs';
import { hasLiveLocationMap, renderLocationCard, leafletHead } from './lib/location_map.mjs';
import { renderSignatureMain } from './lib/signature_page.mjs';
import { renderMajolicaMain } from './lib/signature_majolica.mjs';
import { renderTyrianMain } from './lib/signature_tyrian.mjs';
import { renderMareaMain } from './lib/signature_marea.mjs';
import { renderVersaceMain } from './lib/signature_versace.mjs';
import { renderTierraVivaMain } from './lib/signature_tierraviva.mjs';
import { renderBentleyMain } from './lib/signature_bentley.mjs';
import { renderV2Main, buildV2Stylesheet, assertV2Strings, v2Faqs } from './lib/property_v2.mjs';
import { renderFactBrief, assertFactBriefStrings } from './lib/fact_brief.mjs';
import { placeNode, unitOffers } from './lib/listing_schema.mjs';

const {
  DEFAULT_PROPERTY_WEBHOOK_URL,
  cleanEnvironmentValue,
  projectToPropertyPayload,
  sendPropertyToCrm,
  validatePropertyPayload
} = propertySync;

const projectsDir = path.resolve('content/liora-projects');
const conventionalImageDir = 'assets/liora/projects';
const developmentsPage = path.resolve('developments.html');
const generatedProjectsStart = '<!-- NUEVA GENERATED PROJECTS START -->';
const generatedProjectsEnd = '<!-- NUEVA GENERATED PROJECTS END -->';
const generatedArchivedProjectsStart = '<!-- NUEVA GENERATED ARCHIVED PROJECTS START -->';
const generatedArchivedProjectsEnd = '<!-- NUEVA GENERATED ARCHIVED PROJECTS END -->';
const homepagePage = path.resolve('nueva-living-home.html');
const generatedHomeCardsStart = '<!-- NUEVA GENERATED HOME PROJECTS START -->';
const generatedHomeCardsEnd = '<!-- NUEVA GENERATED HOME PROJECTS END -->';
const siteUrl = 'https://nuevaliving.com';
const fontPreloadBlock = (p = '', locale = 'en') => `  <link rel="preload" href="${p}assets/fonts/google/8vIJ7ww63mVu7gt79mT7PkRXMw.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${p}assets/fonts/google/JTUSjIg1_i6t8kCHKm459WlhyyTh89Y.woff2" as="font" type="font/woff2" crossorigin>${locale === 'ar' ? `
  <link rel="preload" href="${p}assets/fonts/arabic/SLXVc1nY6HkvangtZmpQdkhzfH5lkSscQyyS4J0.woff2" as="font" type="font/woff2" crossorigin>` : ''}`;
const signatureCssVersion = fileVersion('assets/liora/nueva-signature.css');
const signatureJsVersion = fileVersion('assets/liora/nueva-signature.js');
const majolicaCssVersion = fileVersion('assets/liora/nueva-majolica.css');
const majolicaJsVersion = fileVersion('assets/liora/nueva-majolica.js');
const tyrianCssVersion = fileVersion('assets/liora/nueva-tyrian.css');
const tyrianJsVersion = fileVersion('assets/liora/nueva-tyrian.js');
const mareaCssVersion = fileVersion('assets/liora/nueva-marea.css');
const mareaJsVersion = fileVersion('assets/liora/nueva-marea.js');
const versaceCssVersion = fileVersion('assets/liora/nueva-versace.css');
const versaceJsVersion = fileVersion('assets/liora/nueva-versace.js');
const tierravivaCssVersion = fileVersion('assets/liora/nueva-tierraviva.css');
const tierravivaJsVersion = fileVersion('assets/liora/nueva-tierraviva.js');
const bentleyCssVersion = fileVersion('assets/liora/nueva-bentley.css');
const bentleyJsVersion = fileVersion('assets/liora/nueva-bentley.js');
const propertyCssVersion = fileVersion('assets/liora/liora-property.css');
const rtlCssVersion = existsSync('assets/liora/liora-rtl.css') ? fileVersion('assets/liora/liora-rtl.css') : '1';
const propertyJsVersion = fileVersion('assets/liora/liora-property.js');
const locationMapCssVersion = fileVersion('assets/liora/nueva-location-map.css');
const locationMapJsVersion = fileVersion('assets/liora/nueva-location-map.js');
const calculatorJsVersion = fileVersion('assets/liora/liora-calculator.js');
// Every development that is not a signature page is built from the one property template
// (lib/property_v2.mjs). Its stylesheet is generated from assets/liora/property-v2/ first, so the
// version stamp below reads the file this run will publish.
buildV2Stylesheet(process.cwd());
assertV2Strings(LOCALES.map((l) => l.code));
assertFactBriefStrings(LOCALES.map((l) => l.code));
// The day each project was first listed (scripts/refresh_listing_dates.mjs writes it from git).
const LISTING_DATES = existsSync('content/listing-dates.json') ? JSON.parse(readFileSync('content/listing-dates.json', 'utf8')) : {};
const v2CssVersion = fileVersion('assets/liora/nueva-property-v2.css');
const v2JsVersion = fileVersion('assets/liora/nueva-property-v2.js');

// General buyer-process questions that apply to every development. A
// project's own `faq` array (if set) is appended after these, for
// anything specific to that particular release.
function defaultFaqs(locale = DEFAULT_LOCALE) {
  return [
    [t('faq.foreigners.q', locale), t('faq.foreigners.a', locale)],
    [t('faq.nie.q', locale), t('faq.nie.a', locale)],
    [t('faq.costs.q', locale), t('faq.costs.a', locale)],
    [t('faq.mortgage.q', locale), t('faq.mortgage.a', locale)],
    [t('faq.offplan.q', locale), t('faq.offplan.a', locale)],
    [t('faq.reservation.q', locale), t('faq.reservation.a', locale)],
    [t('faq.rental.q', locale), t('faq.rental.a', locale)],
    [t('faq.lawyer.q', locale), t('faq.lawyer.a', locale)]
  ];
}

function fileVersion(file) {
  return createHash('sha256').update(readFileSync(path.resolve(file))).digest('hex').slice(0, 12);
}

// Availability-table bedroom values are formulaic data strings ("3 bedrooms",
// "Apartment · 2 bed / 2 bath", "5 bed / 6 bath"), not prose -- so they are
// localized by re-formatting the numbers through strings.json templates
// rather than by hand-translating 200+ near-identical data rows. Anything
// that does not match a known shape is returned untouched, so an unusual
// value degrades to English rather than being mangled.
// Unit size values are mostly bare figures ("155 m²") that need no
// translation, but some carry English qualifiers -- "581.72 m² built /
// 985.98 m² plot", "370 m², private pool". Those are re-composed through
// strings.json templates so the numbers stay untouched while the words
// follow the reader's language. Unrecognised shapes pass through as-is.
function localizedUnitSize(value, locale = DEFAULT_LOCALE) {
  if (!value || locale === DEFAULT_LOCALE) return value;
  const raw = String(value).trim();

  const builtPlot = /^([\d.,]+)\s*m²\s*built\s*\/\s*([\d.,]+)\s*m²\s*plot$/i.exec(raw);
  if (builtPlot) return t('unit.builtPlot', locale, { built: builtPlot[1], plot: builtPlot[2] });

  const pool = /^(.+?),\s*private pool$/i.exec(raw);
  if (pool) return t('unit.withPrivatePool', locale, { size: localizedUnitSize(pool[1], locale) });

  // Some projects bake the label into the value -- "149.74 m² total built"
  // rather than a figure and a separate label -- so it never reaches
  // localizedSizeLabel() and shipped in English on all nine locales. Match a
  // trailing label against the same SIZE_LABELS table the split path uses, so
  // both spellings of the same data end up in the same place.
  const trailing = /^(.+?\s*(?:m²|sqm))\s+([a-z][a-z ]*)$/i.exec(raw);
  if (trailing) {
    const label = SIZE_LABELS[trailing[2].trim().toLowerCase()]?.[locale];
    // Localise the unit in the same pass, otherwise one project prints m² and
    // another sqm on the same locale for the same kind of measurement.
    if (label) {
      const figure = trailing[1].replace(/\bsqm\b/i, SIZE_UNIT[locale] || 'sqm');
      return `${figure} ${label}`;
    }
  }

  // A bare figure with no qualifier -- "89.66 sqm" -- matched none of the
  // branches above and returned unchanged, so the English unit and decimal
  // point printed on every translated page while a labelled size right next
  // to it read "m²". This is the commonest shape on the site.
  const bare = /^([\d.,]+)\s*(?:m²|sqm)$/i.exec(raw);
  if (bare) return localizedSizeFigure(bare[1], locale);

  return raw;
}

// "705.15 sqm built, 128.45 sqm terrace, 70.00 sqm garden" reads as one
// wrapped sentence when it lands in a single card stat -- three numbers
// competing for the reader's eye with no separation. Split it into its own
// [label, value] pair per segment so each figure gets its own stat cell;
// falls back to the raw string (as one "Size" fact) for anything that
// doesn't match the "number unit label" shape, e.g. a plain "103 m2".
// A multi-part size string carries its own labels -- "368.63 sqm built,
// 140.00 sqm terrace, 475.00 sqm plot" -- and they were capitalised and
// printed as authored, so two projects shipped "Built", "Terrace" and "Plot"
// into all nine locales. The other twenty-eight have single-value sizes and
// no label at all, which is why nothing looked wrong.
//
// Translating here rather than in those two project.json files means the next
// project with a multi-part size is covered without anyone remembering.
const SIZE_LABELS = {
  built: { es: 'construido', fr: 'construit', de: 'bebaut', ru: 'застройка', ar: 'مبنية', nl: 'bebouwd', pl: 'powierzchnia zabudowy', sv: 'byggyta', no: 'bebygd' },
  'total built': { es: 'construido total', fr: 'construit total', de: 'bebaut gesamt', ru: 'общая застройка', ar: 'إجمالي المبني', nl: 'totaal bebouwd', pl: 'całkowita powierzchnia zabudowy', sv: 'total byggyta', no: 'totalt bebygd' },
  usable: { es: 'superficie útil', fr: 'surface utile', de: 'Wohnfläche', ru: 'полезная площадь', ar: 'مساحة صافية', nl: 'gebruiksoppervlak', pl: 'powierzchnia użytkowa', sv: 'boarea', no: 'innvendig areal' },
  terrace: { es: 'terraza', fr: 'terrasse', de: 'Terrasse', ru: 'терраса', ar: 'تراس', nl: 'terras', pl: 'taras', sv: 'terrass', no: 'terrasse' },
  plot: { es: 'parcela', fr: 'parcelle', de: 'Grundstück', ru: 'участок', ar: 'قطعة أرض', nl: 'perceel', pl: 'działka', sv: 'tomt', no: 'tomt' },
  garden: { es: 'jardín', fr: 'jardin', de: 'Garten', ru: 'сад', ar: 'حديقة', nl: 'tuin', pl: 'ogród', sv: 'trädgård', no: 'hage' },
  // A private pool is a labelled area on this scheme's plans, so it needs a
  // word here as well as the "370 m², private pool" phrase handled above.
  'private pool': { es: 'piscina privada', fr: 'piscine privée', de: 'Privatpool', ru: 'частный бассейн', ar: 'مسبح خاص', nl: 'privézwembad', pl: 'basen prywatny', sv: 'egen pool', no: 'eget basseng' },
  solarium: { es: 'solárium', fr: 'solarium', de: 'Solarium', ru: 'солярий', ar: 'سولاريوم', nl: 'solarium', pl: 'solarium', sv: 'solterrass', no: 'solterrasse' },
  // Ground-floor homes that come with a private lower level, listed as a
  // separate area on the price list. Without a word here the figure reached
  // every locale page with "basement" still in English.
  basement: { es: 'sótano', fr: 'sous-sol', de: 'Untergeschoss', ru: 'цокольный этаж', ar: 'قبو', nl: 'kelder', pl: 'piwnica', sv: 'källare', no: 'kjeller' },
  interior: { es: 'interior', fr: 'intérieur', de: 'Innenfläche', ru: 'внутренняя площадь', ar: 'مساحة داخلية', nl: 'binnenoppervlak', pl: 'powierzchnia wewnętrzna', sv: 'inneryta', no: 'innvendig areal' },
  total: { es: 'en total', fr: 'au total', de: 'gesamt', ru: 'всего', ar: 'الإجمالي', nl: 'totaal', pl: 'łącznie', sv: 'totalt', no: 'totalt' }
};

// The two projects with a multi-part size carry no unit overlay, so the raw
// "368.63 sqm" flowed through untouched: an English unit and an English
// decimal point on every locale page. Everywhere else the figure is
// pre-formatted in the project's own overlay, which is why this was the only
// place it showed.
const SIZE_UNIT = { es: 'm²', fr: 'm²', de: 'm²', ru: 'м²', ar: 'م²', nl: 'm²', pl: 'm²', sv: 'm²', no: 'm²' };
const DECIMAL_COMMA = new Set(['es', 'de', 'nl', 'pl', 'sv', 'no']);

function localizedSizeFigure(num, locale) {
  const unit = SIZE_UNIT[locale] || 'sqm';
  const figure = DECIMAL_COMMA.has(locale) ? num.replace('.', ',') : num;
  return `${figure} ${unit}`;
}

function localizedSizeLabel(label, locale) {
  const translated = SIZE_LABELS[label.trim().toLowerCase()]?.[locale];
  const text = translated || label.trim();
  return text.replace(/^\p{L}/u, (c) => c.toUpperCase());
}

// A size with no word after it ("103 m\u00b2") is labelled with what the project's own documents
// say it measures, when they do: availability.sizeBasis is "interior", "built" or "total".
// Without it the label stays the bare "Size", which is what the developer's list says.
const SIZE_BASIS_KEY = { interior: 'card.sizeInterior', built: 'card.sizeBuilt', total: 'card.sizeTotal' };
function sizeLabelFor(project, locale) {
  const basis = project?.availability?.sizeBasis;
  const size = t('availability.size', locale);
  if (!SIZE_BASIS_KEY[basis]) return size;
  return `${size} (${t(SIZE_BASIS_KEY[basis], locale).toLowerCase()})`;
}

function unitSizeFacts(value, locale = DEFAULT_LOCALE, bareLabel = t('availability.size', locale)) {
  const raw = String(value || '').trim();
  if (!raw) return [];

  // "581.72 m² built / 1,090.20 m² plot" -- two figures joined by a slash. It
  // was one "Size" cell for the villas without a thousands separator, and for the
  // two plots over a thousand it was split at the comma INSIDE the number, so
  // the card printed "Built / 1" with 581.72 and "Plot" with 090.20. Now it is
  // two facts, for every villa, in every language. A string still in English on
  // a translated page has no translated labels to show, so it keeps the old
  // single cell and its template.
  const slashPair = /^(\d[\d.,\s\u00a0\u202f]*?)\s*(sqm|m²|м²|م²)\s+(.+?)\s*\/\s*(\d[\d.,\s\u00a0\u202f]*?)\s*(sqm|m²|м²|م²)\s+(.+)$/i.exec(raw);
  if (slashPair) {
    const [, n1, u1, l1, n2, u2, l2] = slashPair;
    const english = SIZE_LABELS[l1.trim().toLowerCase()] && SIZE_LABELS[l2.trim().toLowerCase()];
    if (locale === DEFAULT_LOCALE || !english) {
      return [
        [localizedSizeLabel(l1, locale), `${n1.trim()} ${u1}`],
        [localizedSizeLabel(l2, locale), `${n2.trim()} ${u2}`]
      ];
    }
  }

  // Segments are joined by a comma AND a space. A comma inside a figure
  // ("1,090.20") has no space after it and must not split.
  const segments = raw.split(/,\s+/);
  if (segments.length < 2) return [[bareLabel, localizedUnitSize(raw, locale)]];

  const parts = [];
  for (const segment of segments) {
    const match = /^([\d.,]+)\s*(sqm|m²)\s+(.+)$/i.exec(segment.trim());
    if (!match) return [[bareLabel, localizedUnitSize(raw, locale)]];
    const [, num, unit, label] = match;
    parts.push([
      localizedSizeLabel(label, locale),
      locale === DEFAULT_LOCALE ? `${num} ${unit}` : localizedSizeFigure(num, locale)
    ]);
  }
  return parts;
}

// Same multi-part size, rendered for the table's single Size cell: one
// figure per line instead of one comma-run sentence, so the column stays
// scannable both on desktop and in the mobile label/value stack.
function renderSizeCell(value, locale = DEFAULT_LOCALE) {
  const facts = unitSizeFacts(value, locale);
  if (facts.length <= 1) return esc(localizedUnitSize(value, locale));
  return facts.map(([label, val]) => `<span class="unit-size-part"><strong>${esc(val)}</strong> <em>${esc(label)}</em></span>`).join('');
}

// A floor label is built from parts -- "Ground Floor, Block 2" -- so it is
// translated from parts. UNIT_FLOORS still wins when it has the whole string,
// because a few labels read better written out than composed; everything else
// is split on commas and "&", each segment translated, and anything
// unrecognised passed through. An identifier like "A1" or "(Olive Tree)" is
// meant to survive untranslated.
// "EUR 458,000" in English, and in every locale whose overlay happens to
// carry a price. Eighteen projects had no overlay for their units, so five
// languages printed the English form -- an English thousands comma and a
// currency code where the language uses a symbol or a word.
//
// The shapes below are the ones the existing overlays already use, so a
// project with an overlay and one without now read the same.

// Projects store a unit price either as "EUR 527,500" or as "€527,500", and
// only the first shape was matched here. The other 269 of the site's 543 unit
// prices fell straight through and printed English formatting on every one of
// the nine translated pages -- "€527,500" where Spanish writes "527.500 €".
// Nothing failed, because a price is a price: only reading the Spanish page
// next to the English one showed it.
function localizedUnitPrice(value, locale = DEFAULT_LOCALE) {
  if (!value || locale === DEFAULT_LOCALE) return value;
  // A price is sometimes quoted with the tax on the end -- "€772,000 + VAT" --
  // and that trailing qualifier stopped the match, so those prices printed
  // English grouping and the English word on all nine translated pages while
  // the plain ones beside them were localised.
  const match = /^(?:EUR|€)\s*([\d,]+)(\s*\+\s*(?:VAT|IVA))?$/.exec(String(value).trim());
  if (!match) return value;
  if (!PRICE_FORMAT[locale]) return value;
  const price = PRICE_FORMAT[locale](match[1]);
  return match[2] ? t('unit.priceWithVat', locale, { price }) : price;
}

// A range is two prices with a dash between them, or a single price when the
// project has one unit left. Either way each side goes through the same
// formatter as a unit price.
function localizedPriceRange(value, locale = DEFAULT_LOCALE) {
  if (!value || locale === DEFAULT_LOCALE) return value || '';
  return String(value)
    .split(/(\s*[-–—]\s*)/)
    .map((piece) => (/^\s*[-–—]\s*$/.test(piece) ? piece : localizedUnitPrice(piece, locale)))
    .join('');
}

// German capitalises common nouns in any position and Arabic is caseless, so a
// mid-phrase segment keeps the capital it was stored with.
const NOUN_CASE_LOCALES = new Set(['de', 'ar']);

// A few stored parts start with a name rather than a noun -- "Sky Villa ...",
// "Villa Premium" -- and those keep their capital wherever they sit.
const PROPER_SEGMENT_START = new Set(['Sky', 'Premium', 'Deluxe', 'Superior']);

function lowercaseSegmentStart(segment) {
  const first = segment.split(/\s+/)[0];
  if (PROPER_SEGMENT_START.has(first)) return segment;
  const lower = segment[0]?.toLocaleLowerCase();
  if (!lower || lower === segment[0]) return segment;
  return lower + segment.slice(1);
}

function localizedFloorSegment(segment, locale) {
  const trimmed = segment.trim();
  if (!trimmed) return trimmed;

  const whole = FLOOR_PARTS[trimmed.toLowerCase()]?.[locale];
  if (whole) return whole;

  // "Block 4", "Building A1", "Portal 2", "Level 3"
  const prefixed = /^([A-Za-zÁ-ú-]+)\s+(.+)$/.exec(trimmed);
  if (prefixed) {
    const word = FLOOR_PREFIXES[prefixed[1].toLowerCase()]?.[locale];
    if (word) return `${word} ${prefixed[2]}`;
  }

  // "4th Floor", "1st Floor"
  const ordinal = /^(\d+)(?:st|nd|rd|th)\s+floor$/i.exec(trimmed);
  if (ordinal) {
    const word = FLOOR_PREFIXES.floor[locale];
    if (word) return `${word} ${ordinal[1]}`;
  }

  // "First Floor A" -- a known part with a unit identifier hanging off it.
  const tagged = /^(.+?)\s+([A-Z]\d?)$/.exec(trimmed);
  if (tagged) {
    const head = FLOOR_PARTS[tagged[1].toLowerCase()]?.[locale];
    if (head) return `${head} ${tagged[2]}`;
  }

  // "341 Penthouse", "203 Duplex" -- a number naming the unit, then its type.
  // Every target language puts the type first, so the pieces swap.
  const numbered = /^(\d+)\s+(.+)$/.exec(trimmed);
  if (numbered) {
    const head = FLOOR_PARTS[numbered[2].toLowerCase()]?.[locale];
    if (head) return `${head} ${numbered[1]}`;
  }

  // "Third Floor (Penthouse)", "Building B (Penthouse)",
  // "Unit 14 (Building 4, 1st floor, G)" -- the parenthetical can itself be a
  // comma-separated list, so each piece goes back through this function.
  const suffixed = /^(.+?)\s+\((.+)\)$/.exec(trimmed);
  if (suffixed) {
    const head = localizedFloorSegment(suffixed[1], locale);
    const tail = suffixed[2].split(/,\s*/)
      .map((piece) => localizedFloorSegment(piece, locale))
      .join(', ');
    if (head !== suffixed[1] || tail !== suffixed[2]) return `${head} (${tail})`;
  }

  return trimmed;
}

function localizedUnitFloor(value, locale = DEFAULT_LOCALE) {
  if (!value || locale === DEFAULT_LOCALE) return value;
  const raw = String(value).trim();
  const whole = UNIT_FLOORS[raw]?.[locale];
  if (whole) return whole;
  let seenSegment = false;
  return raw
    .split(/(,\s*|\s+&\s+)/)
    .map((piece) => {
      // The separator comes from the English source, so Arabic inherited a Latin
      // comma into text that uses the Arabic one everywhere else.
      if (/^(,\s*|\s+&\s+)$/.test(piece)) {
        return locale === 'ar' && piece.startsWith(',') ? piece.replace(',', '،') : piece;
      }
      const out = localizedFloorSegment(piece, locale);
      // FLOOR_PARTS stores each part as a standalone label, so every one of them
      // is capitalised. Glued together -- "Parter, Poziom ogrodu" -- only the
      // first segment still starts a phrase; the rest are ordinary nouns and
      // read as Title Case if left alone. German capitalises nouns anywhere and
      // Arabic has no case, so both keep the stored form.
      const lowered = seenSegment && !NOUN_CASE_LOCALES.has(locale)
        ? lowercaseSegmentStart(out)
        : out;
      seenSegment = true;
      return lowered;
    })
    .join('');
}

function localizedUnitBedrooms(value, locale = DEFAULT_LOCALE) {
  if (!value || locale === DEFAULT_LOCALE) return value;
  const raw = String(value).trim();

  const typePrefix = /^(Apartment|Villa|Penthouse|Townhouse|Duplex)\s*·\s*(.+)$/i.exec(raw);
  if (typePrefix) {
    const typeKey = `unit.type${typePrefix[1][0].toUpperCase()}${typePrefix[1].slice(1).toLowerCase()}`;
    const type = t(typeKey, locale);
    const rest = localizedUnitBedrooms(typePrefix[2], locale);
    return `${type === typeKey ? typePrefix[1] : type} · ${rest}`;
  }

  const bedBath = /^(\d+)\s*bed\s*\/\s*(\d+)\s*bath$/i.exec(raw);
  if (bedBath) return t('unit.bedBath', locale, { b: bedBath[1], ba: bedBath[2] });

  const bedroomsBath = /^(\d+)\s*bedrooms?\s*\/\s*(\d+)\s*bathrooms?$/i.exec(raw);
  if (bedroomsBath) return t('unit.bedroomsBathrooms', locale, { n: bedroomsBath[1], m: bedroomsBath[2] });

  // A study the developer's price list counts as a bedroom: the plans name it
  // STUDIO and it is the size of a box room, so the page says what it is.
  const study = /^(\d+)\s*bedrooms?\s*\+\s*study$/i.exec(raw);
  if (study) return t('unit.bedroomsStudy', locale, { n: study[1] });

  const plain = /^(\d+)\s*bedrooms?$/i.exec(raw);
  if (plain) {
    return Number(plain[1]) === 1
      ? t('unit.bedroomCount', locale, { n: plain[1] })
      : t('unit.bedroomsCount', locale, { n: plain[1] });
  }

  return raw;
}

function esc(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function attr(name, value) {
  return value === undefined || value === null || value === '' ? '' : ` ${name}="${esc(value)}"`;
}

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

function conventionalImage(slug, key) {
  const names = key === 'privateViewing' ? ['privateViewing', 'private-viewing'] : [key];
  const candidate = names
    .flatMap((name) => ['jpg', 'jpeg', 'png', 'webp'].map((ext) => path.join(conventionalImageDir, slug, `${name}.${ext}`)))
    .find((item) => existsSync(item));
  return candidate || '';
}

function image(project, key, fallback = {}) {
  const img = project.images?.[key] || {};
  return {
    ...fallback,
    ...img,
    src: img.src || conventionalImage(project.slug, key) || fallback.src || ''
  };
}

function imageTag(img, className = '', loading = 'lazy', { priority = false } = {}) {
  const style = img.focus ? ` style="object-position: ${esc(img.focus)};"` : '';
  // The LCP image must not be lazy-loaded, and benefits from an explicit
  // priority hint so the browser fetches it ahead of other subresources.
  const loadingAttr = priority ? ' loading="eager" fetchpriority="high"' : (loading ? attr('loading', loading) : '');
  return `<img${className ? ` class="${className}"` : ''} src="${esc(img.src)}" alt="${esc(img.alt || '')}"${attr('width', img.width)}${attr('height', img.height)}${loadingAttr} decoding="async"${style}>`;
}

// Wraps an image in <picture> with WebP sources when the derivatives
// generated by scripts/generate_image_derivatives.py exist on disk. WebP
// runs ~58% smaller than these JPEGs, which matters most for the hero --
// it is the LCP element on every property page. Falls back to the plain
// <img> when a derivative is missing, so nothing breaks if one is absent.
function pictureTag(img, className = '', loading = 'lazy', options = {}) {
  const match = String(img.src || '').match(/^(.*)\.(?:jpe?g)$/i);
  if (!match) return imageTag(img, className, loading, options);
  const base = match[1];
  if (!existsSync(`${base}.webp`)) return imageTag(img, className, loading, options);
  const srcset = [
    [`${base}-640.webp`, 640],
    [`${base}-960.webp`, 960],
    [`${base}.webp`, img.width || 1920]
  ].filter(([file]) => existsSync(file)).map(([file, w]) => `${esc(file)} ${w}w`).join(', ');
  const sizes = options.sizes || '100vw';
  return `<picture>
        <source type="image/webp" srcset="${srcset}" sizes="${esc(sizes)}">
        ${imageTag(img, className, loading, options)}
      </picture>`;
}

function responsiveCardImageTag(img) {
  const match = String(img.src || '').match(/^(.*)\.(?:jpe?g)$/i);
  if (!match || !match[1].includes('/cards/')) return imageTag(img);
  const base = match[1];
  const sizes = '(max-width: 760px) calc(100vw - 50px), (max-width: 1100px) 50vw, 33vw';
  return `<picture class="project-card-picture">
              <source type="image/avif" srcset="${esc(base)}-640.avif 640w, ${esc(base)}-900.avif 900w" sizes="${sizes}">
              <source type="image/webp" srcset="${esc(base)}-640.webp 640w, ${esc(base)}-900.webp 900w" sizes="${sizes}">
              ${imageTag(img)}
            </picture>`;
}

function assetUrl(src = '') {
  if (/^https?:\/\//i.test(src)) return src;
  return `${siteUrl}/${String(src).replace(/^\/+/, '')}`;
}

function cardImage(project) {
  const hero = image(project, 'hero');
  const card = project.card?.image || {};
  return {
    ...hero,
    ...card,
    src: card.src || conventionalImage(project.slug, 'card') || hero.src
  };
}

function pairs(items = [], className = '') {
  return items.map(([label, value]) => `<div${className ? ` class="${className}"` : ''}><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join('\n');
}

function paragraphs(items = []) {
  return items.map((item) => `<p>${esc(item)}</p>`).join('\n');
}

// A highlight is either a whole sentence or a [label, detail] pair. The pair
// form used to fall through to String(array), which printed the separator the
// language never asked for -- "Glazing,Anodised black aluminium" -- in all ten
// locales on the three projects that use it.
function featureList(items = []) {
  const line = (item) => (Array.isArray(item) ? item.filter(Boolean).join(' — ') : item);
  return `<ul class="feature-list">\n${items.map((item) => `            <li>${esc(line(item))}</li>`).join('\n')}\n          </ul>`;
}

// Matterport embeds accept flags that strip their chrome. title=0 removes the
// model title -- which is the developer's own project name, not the name this
// site publishes -- and brand=0 removes Matterport's branding. Both are forced
// on regardless of how the URL was stored, so a pasted share link cannot leak
// the name back onto the page.
function tourEmbedUrl(rawUrl) {
  const url = new URL(String(rawUrl));
  url.searchParams.set('title', '0');
  url.searchParams.set('brand', '0');
  url.searchParams.set('help', '0');
  return url.toString();
}

function localizedCategory(category, locale) {
  if (!category) return category;
  const key = `mediaCategory.${category}`;
  // On a localized build the project's i18n overlay may already have
  // translated the category, so no `mediaCategory.<English>` key exists.
  // Without this guard t() falls back to returning the key itself and the
  // gallery tile reads "mediaCategory.Exteriores".
  return hasString(key) ? t(key, locale) : category;
}

// A project with more than one cleared film lists the others under the main one. Each tile swaps
// its film into the player above (the same lazy player: nothing is fetched until it is played),
// and says whether the film was shot on site, computer-generated or a lifestyle film with actors,
// so a render is never taken for the finished building. The main film leads the row so a visitor
// can go back to it.
function filmDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function renderFilmStrip(project, video, locale) {
  const films = project.media?.films;
  if (!Array.isArray(films) || !films.length) return '';
  const all = [{ ...video, kind: video.kind || 'filmed', thumb: video.thumb || video.mobilePoster || video.poster, caption: video.caption, main: true }, ...films];
  const tiles = all.map((film, index) => {
    const kind = t(`media.filmKind.${film.kind || 'filmed'}`, locale);
    return `<li><button type="button" class="project-films-item${index === 0 ? ' is-current' : ''}"${index === 0 ? ' aria-current="true"' : ''} data-project-film
                data-film-desktop="${esc(film.desktopSrc)}" data-film-mobile="${esc(film.mobileSrc || film.desktopSrc)}"
                data-poster-desktop="${esc(film.poster || '')}" data-poster-mobile="${esc(film.mobilePoster || film.poster || '')}"
                data-film-title="${esc(film.title || '')}" data-film-caption="${esc(film.main ? (film.caption || '') : kind)}"
                aria-label="${esc(t('media.playFilm', locale))}: ${esc(film.title || '')}">
                <img src="${esc(film.thumb || film.poster || '')}" alt="" width="480" height="270" loading="lazy" decoding="async">
                ${film.duration ? `<span class="project-films-time">${filmDuration(film.duration)}</span>` : ''}
                <span class="project-films-text"><small>${esc(kind)}</small><strong>${esc(film.title || '')}</strong></span>
              </button></li>`;
  }).join('\n              ');
  return `<div class="project-films" data-project-films>
            <div class="project-films-head"><span>${t('media.moreFilms', locale)}</span><small>${esc(t('media.filmCount', locale, { count: all.length }))}</small></div>
            <ul class="project-films-list">
              ${tiles}
            </ul>
          </div>`;
}

function renderProjectMedia(project, locale = DEFAULT_LOCALE) {
  const media = project.media;
  if (!media?.items?.length) return { section: '', dialog: '' };

  const video = media.video;
  const videoBlock = video?.desktopSrc ? `<figure class="project-media-film reveal-soft" data-project-video-shell>
          <div class="project-media-film-frame">
            <video
              playsinline
              preload="none"
              poster="${esc(video.poster || '')}"
              data-project-video
              data-video-desktop="${esc(video.desktopSrc)}"
              data-video-mobile="${esc(video.mobileSrc || video.desktopSrc)}"
              data-poster-desktop="${esc(video.poster || '')}"
              data-poster-mobile="${esc(video.mobilePoster || video.poster || '')}"
              aria-label="${esc(video.alt || `${project.name} film`)}"
            ></video>
            <button type="button" class="project-media-film-play" data-project-video-play aria-label="${esc(t('media.playFilm', locale))} ${esc(video.title || `${project.name} film`)}">
              <span class="project-media-film-play-icon" aria-hidden="true"></span>
              <span>${t('media.playFilm', locale)}</span>
            </button>
          </div>
          <figcaption>
            <span>${t('media.film', locale)}</span>
            <strong data-project-video-title>${esc(video.title || '')}</strong>
            <p data-project-video-caption>${esc(video.caption || '')}</p>
          </figcaption>
          ${renderFilmStrip(project, video, locale)}
        </figure>` : '';

  /* A 360 tour is a third-party embed weighing several megabytes, so it loads
     only when asked: the poster is a still from the project, and the iframe
     replaces it on click. Matterport's own title bar and branding are switched
     off (title=0&brand=0) because the tour is titled with the developer's
     project name, which this site does not publish. */
  const tour = media.tour;
  const tourBlock = tour?.url ? `<figure class="project-tour reveal-soft" data-project-tour>
          <div class="project-tour-frame">
            <button type="button" class="project-tour-launch" data-tour-launch data-tour-src="${esc(tourEmbedUrl(tour.url))}" aria-label="${esc(t('media.openVirtualTour', locale))}">
              ${tour.poster ? pictureTag({ src: tour.poster, alt: tour.alt || '', width: tour.width || 1600, height: tour.height || 900 }, '', 'lazy', { sizes: MEDIA_TILE_SIZES }) : ''}
              <span class="project-tour-cta">
                <span class="project-tour-cta-icon" aria-hidden="true"></span>
                <span>${t('media.openVirtualTour', locale)}</span>
              </span>
            </button>
          </div>
          <figcaption>
            <span>${t('media.virtualTour', locale)}</span>
            <strong>${esc(tour.title || '')}</strong>
            <p>${esc(tour.caption || t('media.tourLoads', locale))}</p>
          </figcaption>
        </figure>` : '';

  const categories = [...new Set(media.items.map((item) => item.category).filter(Boolean))];
  const cards = categories.map((category) => {
    const categoryItems = media.items.filter((item) => item.category === category);
    const item = categoryItems[0];
    const count = categoryItems.length;
    const categoryLabel = localizedCategory(category, locale);
    const imageLabel = count === 1 ? t('media.imageCountSingular', locale) : t('media.imagesCount', locale, { count });
    return `<button type="button" class="project-media-card project-media-card--category" data-media-category="${esc(category)}" aria-label="${esc(t('media.viewImagesInCategory', locale, { count, category: categoryLabel }))}">
              ${pictureTag(item, '', 'lazy', { sizes: MEDIA_TILE_SIZES })}
              <span class="project-media-caption">
                <small>${esc(categoryLabel)}</small>
                <strong>${esc(item.caption || '')}</strong>
                <span class="project-media-card-cta">${esc(imageLabel)} <span aria-hidden="true">${isRtl(locale) ? '&#8592;' : '&#8594;'}</span></span>
              </span>
            </button>`;
  }).join('\n            ');

  // The gallery dialog was loading the full-size masters -- over 1MB each on
  // some projects, forty of them on Elviria. Hand it the WebP derivative
  // where one exists and keep the master as the fallback.
  const mediaData = JSON.stringify(media.items.map((item) => ({
    src: item.src,
    webp: (() => {
      const match = String(item.src || '').match(/^(.*)\.(?:jpe?g)$/i);
      return match && existsSync(`${match[1]}-960.webp`) ? `${match[1]}-960.webp` : '';
    })(),
    alt: item.alt || '',
    width: item.width || 1600,
    height: item.height || 900,
    caption: item.caption || '',
    category: item.category ? localizedCategory(item.category, locale) : t('media.kicker', locale)
  }))).replace(/</g, '\\u003c');

  const facts = (media.facts || []).map(([value, label]) => `<div class="media-fact"><strong>${esc(value)}</strong><span>${esc(label)}</span></div>`).join('\n          ');

  return {
    section: `<section class="project-section project-media-section" id="media">
      <div class="project-inner">
        <div class="project-media-intro reveal-soft">
          <div>
            <span class="section-kicker">${t('media.kicker', locale)}</span>
            <div class="rule"></div>
            <h2 class="section-headline">${media.headlineHtml}</h2>
          </div>
          <p class="project-lead">${esc(media.copy)}</p>
        </div>
        ${facts ? `<div class="media-facts reveal-soft">${facts}</div>` : ''}
        ${videoBlock}
        ${tourBlock}
        <div class="project-media-grid project-media-grid--categories" data-media-grid>
          ${cards}
        </div>
        <div class="media-gallery-footer">
          <button type="button" class="btn project-btn ghost media-show-all" data-media-show-all>${t('media.viewAllImages', locale, { count: media.items.length })}</button>
          <p class="media-note">${esc(media.note || t('media.defaultNote', locale))}</p>
        </div>
      </div>
    </section>`,
    dialog: `<dialog class="project-media-dialog" id="projectMediaDialog" aria-label="${esc(project.name)} media viewer">
      <div class="project-media-dialog-shell" data-media-dialog-shell>
        <button type="button" class="media-dialog-close" data-media-close aria-label="${t('media.close', locale)}">${t('media.close', locale)}</button>
        <button type="button" class="media-dialog-nav media-dialog-prev" data-media-prev aria-label="${t('media.previousImage', locale)}">&#8592;</button>
        <figure class="media-dialog-figure">
          <img src="" alt="" width="1600" height="900" decoding="async" data-media-dialog-image>
          <figcaption><span data-media-dialog-count></span><strong data-media-dialog-caption></strong></figcaption>
        </figure>
        <button type="button" class="media-dialog-nav media-dialog-next" data-media-next aria-label="${t('media.nextImage', locale)}">&#8594;</button>
        <div class="media-dialog-stack" data-media-dialog-stack hidden>
          <div class="media-dialog-stack-count" data-media-dialog-stack-count></div>
        </div>
      </div>
    </dialog>
    <script type="application/json" id="projectMediaData">${mediaData}</script>`
  };
}

// The project page used to carry two fact panels: the quick-facts band under
// the hero (starting price, location, type, bedrooms, delivery, status,
// project type, availability) and a second four-card grid beside the
// overview copy (collection, outdoor living, orientation, design). They said
// overlapping things -- on ten of the fourteen projects the overview's
// "Collection: 88 residences" simply restated the band's "Project type:
// Gated resort-style community, 88 residences" -- and cost two blocks of
// page height to do it.
//
// One panel now carries both. A metric is dropped when the band already
// covers it, either by label or because its value is already contained in
// one of the band's values.
function mergedProjectFacts(project, sourceProject = project) {
  const facts = quickFacts(project);
  const metrics = project.overview?.metrics || [];

  // Every duplicate decision is made once, against the untranslated
  // project, and applied by index to each language. Deciding per locale
  // gave the same project a different number of facts in each: German kept
  // a metric English dropped because the translated wording no longer
  // matched, and Arabic dropped all four, because a Latin-only normaliser
  // reduced every Arabic label to an empty string that matched anything.
  const sourceFacts = quickFacts(sourceProject);
  const sourceMetrics = sourceProject.overview?.metrics || [];

  const key = (value) => String(value ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

  // The hero panel already states these four, immediately above the band.
  const heroValues = [
    sourceProject.hero?.location,
    sourceProject.hero?.startingPrice,
    sourceProject.hero?.type,
    sourceProject.hero?.delivery
  ].map(key).filter(Boolean);

  const inHero = (value) => heroValues.includes(key(value));

  const covered = (label, value) => sourceFacts.some(([factLabel, factValue]) => {
    if (key(factLabel) && key(factLabel) === key(label)) return true;
    const needle = key(value);
    // Short values ("Villas", "2-4") collide by accident; only treat a
    // substring match as duplication when there is enough of it to mean
    // something.
    return needle.length > 6 && key(factValue).includes(needle);
  });

  const keepFact = sourceFacts.map(([, value]) => !inHero(value));
  const keepMetric = sourceMetrics.map(([label, value]) => !covered(label, value) && !inHero(value));

  // If a locale overlay has a different number of entries than the source,
  // the indexes no longer line up -- keep them all rather than drop the
  // wrong one.
  const factsAligned = facts.length === sourceFacts.length;
  const metricsAligned = metrics.length === sourceMetrics.length;

  return [
    ...facts.filter((_, index) => (factsAligned ? keepFact[index] : true)),
    ...metrics.filter((_, index) => (metricsAligned ? keepMetric[index] : true))
  ];
}

function quickFacts(project) {
  return project.quickFacts || [
    ['Starting price', project.hero?.startingPrice || 'On request'],
    ['Location', project.hero?.location || 'Costa del Sol'],
    ['Property type', project.hero?.type || 'New development residences'],
    ['Delivery', project.hero?.delivery || 'On request']
  ];
}

function actionLink(label, href = '#enquire', extra = '') {
  const prefill = href.startsWith('#enquire') ? ' data-prefill' : '';
  return `<a class="btn project-btn${extra ? ` ${extra}` : ''}" href="${esc(href)}"${prefill}>${esc(label)}</a>`;
}

function ghostAction(label, href = '#enquire') {
  return actionLink(label, href, 'ghost');
}


// Bedroom counts are free text and inconsistent across sources: "3 bedrooms",
// "Villa · 4 bed / 4 bath", "5 bed / 6 bath". The first number attached to a
// "bed" word is the bedroom count in every form we hold; the bathroom count
// always follows a "bath" word, so it never matches first.
function unitBedCount(unit) {
  const match = /(\d+)\s*bed/i.exec(String(unit.bedrooms || ''));
  return match ? Number(match[1]) : null;
}

// A unit sold through Nueva Living stays on the page as a track record, with
// its own label (availability.soldByUs) -- it is not for sale, so it is not
// counted as available anywhere: not in crm.availableUnits, not in the "View
// all N" or "Available Homes" figures, not in the filter chips, the price
// bands or the "Showing N of M" total. `status` is absent on an available
// unit; `sold_by_us` is the only other value.
const UNIT_STATUS_SOLD = 'sold_by_us';
const isSoldUnit = (unit) => unit?.status === UNIT_STATUS_SOLD;
const availableUnitsOf = (units) => (units || []).filter((unit) => !isSoldUnit(unit));

// Prices are display strings ("€1,014,000", "€890,000 + IVA"). Only the
// leading number carries value -- the VAT/IVA suffix has no digits, so
// stripping non-digits is safe.
function unitPriceValue(unit) {
  const digits = String(unit.price || '').replace(/[^\d]/g, '');
  return digits ? Number(digits) : null;
}

// Short, locale-neutral price for band labels: €900k, €1.2M. The table itself
// keeps the exact figure -- these only need to be scannable on a chip.
function compactPrice(value) {
  if (value >= 1_000_000) {
    // Two decimals, trailing zeros trimmed: 2M, 1.5M, 1.75M. Rounding to one
    // decimal would label a €1.75M band boundary "€1.8M" and put units just
    // under the cut in what looks like the wrong band.
    const millions = (value / 1_000_000).toFixed(2).replace(/\.?0+$/, '');
    return `€${millions}M`;
  }
  return `€${Math.round(value / 1000)}k`;
}

// Bands are derived per project rather than fixed site-wide: releases run from
// sub-€400k apartments to €5M villas, so any shared set of thresholds would
// leave most projects with every unit in one band. Split at tertiles, snapped
// to a round step, and drop the whole control if that fails to separate the
// units into at least two groups.
function priceBands(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length < 12) return [];
  const step = sorted[sorted.length - 1] >= 2_000_000 ? 250_000 : 100_000;
  const snap = (value) => Math.round(value / step) * step;
  const cuts = [...new Set([
    snap(sorted[Math.floor(sorted.length / 3)]),
    snap(sorted[Math.floor((sorted.length * 2) / 3)])
  ])].filter((cut) => cut > sorted[0] && cut <= sorted[sorted.length - 1]);
  if (!cuts.length) return [];

  const bands = [];
  let min = 0;
  for (const cut of cuts) {
    bands.push({ min, max: cut });
    min = cut;
  }
  bands.push({ min, max: Infinity });
  // A band nobody falls into is just a dead chip.
  return bands.filter((band) => values.some((v) => v >= band.min && v < band.max)).length === bands.length
    ? bands
    : [];
}

function bandLabel(band, locale) {
  if (band.min === 0) return t('availability.bandUnder', locale, { max: compactPrice(band.max) });
  if (band.max === Infinity) return t('availability.bandOver', locale, { min: compactPrice(band.min) });
  return t('availability.bandBetween', locale, {
    min: compactPrice(band.min),
    max: compactPrice(band.max)
  });
}

// Below this the chips cost more attention than the scrolling they save.
const FILTER_MIN_UNITS = 8;

// Homes of different kinds sharing one list -- apartments and duplex penthouses, say -- can be
// filtered by kind. A unit states its own `type`; without one the kind is read from the floor
// text ("Penthouse", "Duplex penthouse"), and only when some unit does say penthouse or duplex
// are the remaining floors called apartments. A list of one kind gets no filter.
function unitTypeOf(unit) {
  if (unit.type) return String(unit.type);
  const floor = String(unit.floor || '');
  if (/duplex penthouse|penthouse.*duplex|duplex.*penthouse/i.test(floor)) return 'Duplex penthouse';
  if (/penthouse/i.test(floor)) return 'Penthouse';
  if (/duplex|maisonette/i.test(floor)) return 'Duplex';
  return '';
}

function unitTypesOf(units) {
  const stated = units.map(unitTypeOf);
  if (!stated.some(Boolean)) return units.map(() => '');
  return units.map((unit, index) => {
    if (stated[index]) return stated[index];
    return unitFloorKind(unit.floor) === 'type' ? String(unit.floor) : 'Apartment';
  });
}

function localizedUnitType(type, locale) {
  return type === 'Apartment' ? t('availability.typeApartment', locale) : localizedUnitFloor(type, locale);
}

const unitTypeSlug = (type) => String(type).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function renderAvailabilityFilters(units, locale, typeOf = () => '') {
  if (units.length < FILTER_MIN_UNITS) return '';

  const beds = [...new Set(units.map(unitBedCount).filter((n) => n !== null))].sort((a, b) => a - b);
  const types = [...new Set(units.map(typeOf).filter(Boolean))];
  const prices = units.map(unitPriceValue).filter((n) => n !== null);
  const bands = prices.length === units.length ? priceBands(prices) : [];
  // One bedroom count and no usable bands means there is nothing to filter by.
  if (beds.length < 2 && !bands.length && types.length < 2) return '';

  // "€1.75M+" and "€1M – €1.75M" are made of number runs joined by neutral
  // characters. In an RTL paragraph those neutrals take the paragraph
  // direction, so the trailing "+" jumps to the left and the two ends of a
  // range swap. Labels that carry no words are pinned to LTR; ones that do
  // ("أقل من €1M") are left alone so the words stay in reading order.
  const numericOnly = (label) => !/[^\s\d€.,+–\-Mk]/.test(label);
  const chip = (group, value, label, active = false) =>
    `<button type="button" class="availability-chip${active ? ' is-active' : ''}"${numericOnly(label) ? ' dir="ltr"' : ''} data-filter-group="${group}" data-filter-value="${value}" aria-pressed="${active}">${label}</button>`;

  const bedGroup = beds.length < 2 ? '' : `<div class="availability-filter-group">
                <span class="availability-filter-label">${t('availability.bedrooms', locale)}</span>
                <div class="availability-chip-row">
                  ${chip('beds', 'all', t('availability.filterAll', locale), true)}
                  ${beds.map((n) => chip('beds', String(n), t('availability.bedChip', locale, { count: n }))).join('\n                  ')}
                </div>
              </div>`;

  const typeGroup = types.length < 2 ? '' : `<div class="availability-filter-group">
                <span class="availability-filter-label">${t('availability.homeType', locale)}</span>
                <div class="availability-chip-row">
                  ${chip('type', 'all', t('availability.filterAll', locale), true)}
                  ${types.map((type) => chip('type', unitTypeSlug(type), esc(localizedUnitType(type, locale)))).join('\n                  ')}
                </div>
              </div>`;

  const bandGroup = !bands.length ? '' : `<div class="availability-filter-group">
                <span class="availability-filter-label">${t('availability.price', locale)}</span>
                <div class="availability-chip-row">
                  ${chip('price', 'all', t('availability.filterAll', locale), true)}
                  ${bands.map((band) => chip('price', `${band.min}-${band.max === Infinity ? '' : band.max}`, esc(bandLabel(band, locale)))).join('\n                  ')}
                </div>
              </div>`;

  return `<div class="availability-filters" role="group" aria-label="${t('aria.filterHomes', locale)}"
              data-availability-filters
              data-count-template="${esc(t('availability.filterShowing', locale, { shown: '{shown}', total: '{total}' }))}">
              ${typeGroup}
              ${bedGroup}
              ${bandGroup}
              <div class="availability-filter-meta">
                <span class="availability-filter-count" data-availability-count aria-live="polite"></span>
                <button type="button" class="availability-filter-clear" data-availability-clear hidden>${t('availability.filterClear', locale)}</button>
              </div>
            </div>
            <p class="availability-empty" data-availability-empty hidden>${t('availability.filterNone', locale)}</p>`;
}

// A floorplan is worth showing as a picture rather than a link, but most of
// them are PDFs. generate_floorplan_thumbnails renders page one of each to a
// sibling `-thumb.jpg`; where a plan is already an image it is its own thumb.
function floorplanThumb(floorplan) {
  if (!floorplan) return '';
  const asImage = String(floorplan).match(/\.(jpe?g|png)$/i);
  const candidate = asImage ? floorplan : String(floorplan).replace(/\.pdf$/i, '-thumb.jpg');
  return existsSync(candidate) ? candidate : '';
}

// Cards only where the project can actually fill them: a grid of mostly empty
// frames is worse than the table it replaced. A single unit with its own
// floorplan still earns a card -- one populated card reads better than a
// table row for showing off a single resale's layout.
const UNIT_CARD_MIN_COVERAGE = 0.75;

function usesUnitCards(units) {
  if (!units.length) return false;
  const withThumb = units.filter((unit) => floorplanThumb(unit.floorplan)).length;
  return withThumb / units.length >= UNIT_CARD_MIN_COVERAGE;
}

function responsiveThumb(src, alt) {
  const base = String(src).replace(/\.(jpe?g|png)$/i, '');
  const candidates = [[`${base}-640.webp`, 640], [`${base}-960.webp`, 960]]
    .filter(([file]) => existsSync(file))
    .map(([file, width]) => `${esc(file)} ${width}w`);
  const img = `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
  if (!candidates.length) return img;
  return `<picture>
                    <source type="image/webp" srcset="${candidates.join(', ')}" sizes="(max-width: 640px) 88vw, (max-width: 1100px) 46vw, 30vw">
                    ${img}
                  </picture>`;
}


// A layout spin is twenty-one renders of the same apartment, a full circle in
// eighteen-degree steps, lifted from the developer's own type pages. The set
// weighs more than a megabyte, so the page carries one still and loads the
// rest only when a visitor asks -- the same bargain the Matterport block makes.
// Without JavaScript the still is the whole section, and it still says what
// the layout is.
function renderLayoutSpins(project, sourceProject, locale) {
  const layouts = project.layouts;
  if (!layouts?.types?.length) return '';
  // A locale overlay replaces the whole types array, so a translated card
  // carries the name and the meta rows and nothing else: no frame path, no
  // poster, no count. Those belong to the render, not to the language, and are
  // read back off the English project by position -- the same positional
  // contract the residence cards already work under, and guarded alongside it.
  const plates = sourceProject.layouts?.types || [];
  const cards = layouts.types.map((type, position) => {
    const plate = plates[position] || {};
    const stillAlt = plate.alt || '';
    const posterBase = String(plate.poster || '').replace(/\.jpe?g$/i, '');
    return `<article class="layout-spin reveal-soft" data-spin-base="${esc(plate.path)}" data-spin-frames="${Number(plate.frames) || 0}" data-spin-label="${esc(t('layout.viewOf', locale, { index: '{index}', total: '{total}' }))}">
            <h3>${esc(type.name)}</h3>
            <div class="res-meta">
              ${pairs(type.meta)}
            </div>
            <div class="layout-spin-stage" style="aspect-ratio:${Number(plate.width) || 960} / ${Number(plate.height) || 720}" data-spin-stage>
              <picture class="layout-spin-poster" data-spin-poster>
                <source type="image/webp" srcset="${esc(posterBase)}-640.webp 640w, ${esc(posterBase)}-960.webp 960w" sizes="(max-width: 768px) 88vw, 30vw">
                <img src="${esc(plate.poster)}" alt="${esc(stillAlt)}" width="${Number(plate.width) || 960}" height="${Number(plate.height) || 720}" loading="lazy" decoding="async">
              </picture>
            </div>
            <p class="layout-spin-status" data-spin-status aria-live="polite"></p>${type.caption ? `
            <p class="layout-spin-caption">${esc(type.caption)}</p>` : ''}
            <div class="layout-spin-foot">
              <button type="button" class="btn ghost project-btn layout-spin-start" data-spin-start>${t('layout.turn', locale)}</button>
              <p class="layout-spin-hint">${t('layout.hint', locale)}</p>
            </div>
          </article>`;
  }).join('\n          ');

  return `    <section class="project-section" id="layouts">
      <div class="project-inner">
        <div class="reveal-soft">
          <span class="section-kicker">${t('section.layouts', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${layouts.headlineHtml}</h2>
          <p class="project-lead">${esc(layouts.copy)}</p>
        </div>
        <div class="layout-spin-grid">
          ${cards}
        </div>
        <p class="layout-spin-note">${esc(layouts.note)}</p>
      </div>
    </section>`;
}

// The walkthrough ties one house's floor plans to its photographs: pick a
// floor, pick a room on the plan, see the room. It exists because a plan on its
// own does not tell a buyer what a room feels like and a gallery on its own
// does not tell them where it is. Every room is in the page as markup -- the
// plan carries a marker over each room that has a photograph, and the room's
// panel carries the name, the area printed on the plan and the photograph -- so
// without JavaScript the section reads as the plans followed by the rooms. The
// script only chooses which floor and which room to show.
//
// A locale overlay carries the words (names, texts, alt) and nothing else: the
// rectangles over the plan, the photograph paths and the areas are the same in
// every language and are read from the merged project like any other
// structural field. A photograph is named by its path alone; its alt text and
// dimensions come from the gallery entry with the same path, so the same
// picture is described once, in every language, not twice.
function renderWalkthrough(project, locale) {
  const walkthrough = project.walkthrough;
  if (!walkthrough?.floors?.length) return '';
  const media = new Map((project.media?.items || []).map((item) => [item.src, item]));
  let count = 0;
  const floors = walkthrough.floors.map((floor, floorIndex) => ({
    ...floor,
    floorIndex,
    rooms: floor.rooms.map((room) => ({ ...room, number: count++, floorIndex }))
  }));
  const rooms = floors.flatMap((floor) => floor.rooms);
  const start = rooms.find((room) => room.photos?.length) || rooms[0];
  const area = (figure) => (locale === DEFAULT_LOCALE ? `${figure} m²` : localizedSizeFigure(figure, locale));

  const tabs = floors.map((floor) => {
    const active = floor.floorIndex === start.floorIndex;
    return `<button type="button" class="wt-tab" role="tab" id="wt-tab-${floor.floorIndex}" aria-controls="wt-floor-${floor.floorIndex}" aria-selected="${active}" tabindex="${active ? 0 : -1}" data-wt-tab="${floor.floorIndex}">${esc(floor.name)}</button>`;
  }).join('\n            ');

  const plans = floors.map((floor) => {
    const active = floor.floorIndex === start.floorIndex;
    const { width, height } = floor.image;
    const spots = floor.rooms.map((room) => {
      const [x, y, w, h] = room.rect;
      const rect = `<rect class="wt-spot${room.photos?.length ? ' has-photo' : ''}${room === start ? ' on' : ''}" data-wt-room="${room.number}" x="${x}" y="${y}" width="${w}" height="${h}" rx="6" role="button" tabindex="0" aria-label="${esc(room.name)}"><title>${esc(room.name)}</title></rect>`;
      return room.photos?.length
        ? `${rect}<circle class="wt-dot" cx="${Math.round(x + w / 2)}" cy="${Math.round(y + h / 2)}" r="14" aria-hidden="true"/>`
        : rect;
    }).join('');
    return `<div class="wt-floor${active ? ' is-active' : ''}" id="wt-floor-${floor.floorIndex}" role="tabpanel" aria-labelledby="wt-tab-${floor.floorIndex}" data-wt-floor-panel="${floor.floorIndex}">
              <h3 class="wt-floor-name">${esc(floor.name)}</h3>
              <div class="wt-plan">
                ${pictureTag(floor.image, 'wt-plan-img', 'lazy', { sizes: '(max-width: 900px) 92vw, 56vw' })}
                <svg class="wt-overlay" viewBox="0 0 ${width} ${height}" focusable="false">${spots}</svg>
              </div>
            </div>`;
  }).join('\n            ');

  const panels = rooms.map((room) => {
    const photos = (room.photos || []).map((src) => {
      const item = media.get(src) || {};
      return `<figure>${pictureTag({ src, width: item.width, height: item.height, alt: item.alt || '' }, '', 'lazy', { sizes: '(max-width: 900px) 92vw, 36vw' })}</figure>`;
    }).join('');
    const figures = (room.areas || []).map((figure) => `<span dir="ltr">${esc(area(figure))}</span>`).join(' · ');
    return `<article class="wt-room${room === start ? ' is-active' : ''}" id="wt-room-${room.number}" data-wt-room-panel="${room.number}" data-wt-floor="${room.floorIndex}"${room.photos?.length ? ' data-wt-tour' : ''}>
              ${photos
                ? `<div class="wt-photos wt-photos--${room.photos.length}">${photos}</div>`
                : `<p class="wt-nophoto">${t('walkthrough.noPhoto', locale)}</p>`}
              <div class="wt-body">
                <h3>${esc(room.name)}</h3>${figures ? `
                <p class="wt-area">${figures}</p>` : ''}${room.text ? `
                <p class="wt-text">${esc(room.text)}</p>` : ''}
              </div>
            </article>`;
  }).join('\n            ');

  return `

    <section class="project-section walkthrough" id="walkthrough" data-walkthrough data-step="${esc(t('walkthrough.step', locale, { index: '{index}', total: '{total}' }))}">
      <div class="project-inner">
        <div class="reveal-soft">
          <span class="section-kicker">${t('section.walkthrough', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${walkthrough.headlineHtml}</h2>
          <p class="project-lead">${esc(walkthrough.copy)}</p>
        </div>
        <div class="wt-tabs" role="tablist" aria-label="${esc(t('walkthrough.floors', locale))}" hidden data-wt-tabs>
            ${tabs}
        </div>
        <div class="wt-stage">
          <div class="wt-plans">
            ${plans}
          </div>
          <div class="wt-side">
            ${panels}
            <div class="wt-nav" hidden data-wt-nav>
              <button type="button" class="btn ghost project-btn" data-wt-prev>${t('walkthrough.back', locale)}</button>
              <span class="wt-step" data-wt-step aria-live="polite"></span>
              <button type="button" class="btn ghost project-btn" data-wt-next>${t('walkthrough.next', locale)}</button>
            </div>
          </div>
        </div>
        ${walkthrough.note ? `<p class="layout-spin-note">${esc(walkthrough.note)}</p>` : ''}
      </div>
    </section>`;
}

// The "Floor" column holds three different kinds of value across the listings: a floor
// ("Ground floor, Block 2"), a block on its own ("Block 3") and a house type ("Villa",
// "Townhouse"). Printing all of them under "Floor" read as a mistake -- a buyer looking at
// "Floor: Block 5" is right to doubt the rest of the table. Each value now says what it is.
function unitFloorKind(value) {
  const text = String(value || '').trim();
  if (/\b(floor|level|penthouse|ground|basement|duplex|solarium|storey|garden|terrace|lower)\b|\d(?:st|nd|rd|th)\b/i.test(text)) return 'floor';
  if (/^(villa|townhouse|semi-detached|premium villa|deluxe villa|superior villa)\b/i.test(text)) return 'type';
  if (/^(block|bloque|building|portal)\b/i.test(text)) return 'block';
  if (/\bvilla\b/i.test(text) && !/block/i.test(text)) return 'type';
  return 'floor';
}

const UNIT_FLOOR_LABEL_KEY = {
  floor: 'availability.floor', block: 'availability.block', type: 'availability.homeType',
  blockOrType: 'availability.blockOrType', floorOrBlock: 'availability.floorOrBlock', floorOrType: 'availability.floorOrType'
};

// One label for the whole column: the kind every unit shares, "Block / type" when it is
// blocks and house types together, "Floor" otherwise.
function unitFloorColumnKey(units) {
  const kinds = new Set(units.filter((unit) => unit.floor).map((unit) => unitFloorKind(unit.floor)));
  if (kinds.size === 1) return UNIT_FLOOR_LABEL_KEY[[...kinds][0]];
  if (kinds.size === 2 && kinds.has('block') && kinds.has('type')) return UNIT_FLOOR_LABEL_KEY.blockOrType;
  if (kinds.size === 2 && kinds.has('floor') && kinds.has('block')) return UNIT_FLOOR_LABEL_KEY.floorOrBlock;
  if (kinds.size === 2 && kinds.has('floor') && kinds.has('type')) return UNIT_FLOOR_LABEL_KEY.floorOrType;
  return UNIT_FLOOR_LABEL_KEY.floor;
}

function renderUnitCard(unit, project, locale, type = '') {
  const beds = unitBedCount(unit);
  const price = unitPriceValue(unit);
  const thumb = floorplanThumb(unit.floorplan);
  // The unit table and floorplan labels showed the English reference on
  // every locale -- "Ground Floor C", "341 Penthouse" -- while the floor
  // column beside them was translated. The CRM intent below deliberately
  // keeps the English reference, so lead data stays comparable.
  const reference = esc(localizedUnitFloor(unit.reference, locale));

  // A home built over several levels (La Concha View Villa) carries one plan per
  // level in `floorplans: [{ src, floor }]`; `floorplan` stays the first, for the
  // table and the guards. Each plan is labelled with its level, in the locale.
  const levelPlans = (unit.floorplans || []).filter((plan) => floorplanThumb(plan.src));
  const media = levelPlans.length > 1
    ? `<div class="unit-card-plans">${levelPlans.map((plan) => {
      const level = esc(localizedUnitFloor(plan.floor, locale));
      return `<a class="unit-card-plan" href="${esc(plan.src)}" target="_blank" rel="noopener" aria-label="${t('availability.floorplanOf', locale, { reference: level })}">
                  ${responsiveThumb(floorplanThumb(plan.src), t('availability.floorplanOf', locale, { reference: level }))}
                  <span class="unit-card-plan-hint">${level}</span>
                </a>`;
    }).join('')}</div>`
    : thumb
    ? `<a class="unit-card-plan" href="${esc(unit.floorplan)}" target="_blank" rel="noopener" aria-label="${t('availability.floorplanOf', locale, { reference })}">
                  ${responsiveThumb(thumb, t('availability.floorplanOf', locale, { reference }))}
                  <span class="unit-card-plan-hint">${t('availability.viewFloorplan', locale)}</span>
                </a>`
    : '';

  const facts = [
    [t('availability.bedrooms', locale), localizedUnitBedrooms(unit.bedrooms, locale)],
    ...unitSizeFacts(unit.size, locale, sizeLabelFor(project, locale)),
    type && unitFloorKind(unit.floor) !== 'type' ? [t('availability.homeType', locale), localizedUnitType(type, locale)] : null,
    unit.floor ? [t(UNIT_FLOOR_LABEL_KEY[unitFloorKind(unit.floor)], locale), localizedUnitFloor(unit.floor, locale)] : null
  ].filter(Boolean);

  const sold = isSoldUnit(unit);
  // A sold card carries no bed/price data, so the filter can never match it;
  // data-sold lets the script leave it out of the "Showing N of M" total.
  return `<article class="unit-card${sold ? ' is-sold' : ''}" data-unit${sold ? ' data-sold' : ''}${sold || !type ? '' : ` data-type="${unitTypeSlug(type)}"`}${sold || beds === null ? '' : ` data-beds="${beds}"`}${sold || price === null ? '' : ` data-price="${price}"`}>
                ${media}
                <div class="unit-card-body">
                  <div class="unit-card-head">
                    <strong class="unit-card-ref">${reference}</strong>
                    <span class="availability-status${sold ? ' is-sold' : ''}">${t(sold ? 'availability.soldByUs' : 'availability.available', locale)}</span>
                  </div>
                  <dl class="unit-card-facts">
                    ${facts.map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('\n                    ')}
                  </dl>
                  <p class="unit-card-price">${esc(localizedUnitPrice(unit.price, locale))}</p>${sold ? '' : `
                  <a class="unit-card-cta" href="contact.html#contact-form&intent=${encodeURIComponent(`${project.name} - ${unit.reference}`)}">${t('availability.askAboutUnit', locale, { reference })}</a>`}
                </div>
              </article>`;
}

// The hero H1 must never break inside a word -- "Guadalobon" splitting into
// "Guadalobo / n" is the exact thing this guards against. Preventing the break
// alone is not enough: a word too wide for the column would then overflow the
// page instead. So the build measures the longest unbreakable run of the title
// and the stylesheet caps the font size at a width that run is known to fit.
//
// Browsers already break after a real hyphen, so "Villen-Kollektion" counts as
// its longest piece ("Kollektion"), not its full 17 characters. <br> and
// whitespace are break opportunities too; <em>/<span> are inline and are not.
function heroTitleLongestRun(titleHtml = '') {
  const text = String(titleHtml)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;|&#\d+;/gi, 'x');
  const runs = text.split(/[\s\u00a0]+|(?<=-)|(?<=\u2013)|(?<=\u2014)/);
  return runs.reduce((longest, run) => Math.max(longest, run.trim().length), 0) || 10;
}

function renderAvailabilitySiteMaps(availability, locale = DEFAULT_LOCALE) {
  const maps = availability.siteMaps || [];
  if (!maps.length) return '';
  const tiles = maps.map((map) => `<a class="availability-sitemap-tile" href="${esc(map.src)}" target="_blank" rel="noopener" aria-label="${esc(map.caption || t('availability.viewFullSize', locale))}">
              ${pictureTag(map, '', 'lazy', { sizes: '(max-width: 760px) 92vw, (max-width: 1100px) 44vw, 30vw' })}
              <span class="availability-sitemap-caption">${esc(map.caption || '')}</span>
            </a>`).join('\n            ');
  return `<div class="availability-sitemaps reveal-soft">
            <h3 class="availability-sitemaps-title">${t('availability.sitePlans', locale)}</h3>
            <div class="availability-sitemap-grid">
            ${tiles}
            </div>
            ${availability.siteMapsNote ? `<p class="availability-source-note">${esc(availability.siteMapsNote)}</p>` : ''}
          </div>`;
}

function renderAvailabilityRelease(project, locale = DEFAULT_LOCALE) {
  const availability = project.availability || {};
  const units = availability.units || [];
  if (!units.length) return '';

  const hasFloorplans = units.some((unit) => unit.floorplan);
  const hasSize = units.some((unit) => unit.size);
  const hasFloor = units.some((unit) => unit.floor);
  const floorHeading = t(unitFloorColumnKey(units), locale);
  const sizeHeading = sizeLabelFor(project, locale);
  // Filters, counts and price bands are built from what can still be bought.
  const openUnits = availableUnitsOf(units);
  const typeList = unitTypesOf(units);
  const typeByUnit = new Map(units.map((unit, index) => [unit, typeList[index]]));
  const typeOf = (unit) => typeByUnit.get(unit) || '';
  const filters = renderAvailabilityFilters(openUnits, locale, typeOf);
  // Show a unit's kind only where the list has more than one.
  const showTypes = new Set(openUnits.map(typeOf).filter(Boolean)).size > 1;
  const cardGrid = usesUnitCards(units)
    ? `<div class="unit-card-grid" role="list" aria-label="${t('aria.availableUnits', locale)}">
              ${units.map((unit) => renderUnitCard(unit, project, locale, showTypes ? typeOf(unit) : '')).join('\n              ')}
            </div>`
    : '';

  const rows = units.map((unit) => {
    const beds = unitBedCount(unit);
    const price = unitPriceValue(unit);
    const sold = isSoldUnit(unit);
    return `<tr${sold ? ' class="is-sold" data-sold' : ''}${sold || !showTypes || !typeOf(unit) ? '' : ` data-type="${unitTypeSlug(typeOf(unit))}"`}${sold || beds === null ? '' : ` data-beds="${beds}"`}${sold || price === null ? '' : ` data-price="${price}"`}>
                <td data-label="${t('availability.reference', locale)}"><strong>${esc(localizedUnitFloor(unit.reference, locale))}</strong></td>${hasFloor ? `
                <td data-label="${floorHeading}">${esc(localizedUnitFloor(unit.floor, locale))}</td>` : ''}
                <td data-label="${t('availability.bedrooms', locale)}">${esc(localizedUnitBedrooms(unit.bedrooms, locale))}</td>${hasSize ? `
                <td data-label="${sizeHeading}">${renderSizeCell(unit.size, locale)}</td>` : ''}
                <td data-label="${t('availability.price', locale)}"><strong>${esc(localizedUnitPrice(unit.price, locale))}</strong></td>
                <td data-label="${t('availability.status', locale)}"><span class="availability-status${sold ? ' is-sold' : ''}">${t(sold ? 'availability.soldByUs' : 'availability.available', locale)}</span></td>${hasFloorplans ? `
                <td data-label="${t('availability.floorplan', locale)}">${unit.floorplan ? `<a class="availability-floorplan-link" href="${esc(unit.floorplan)}" target="_blank" rel="noopener">${t('availability.viewPdf', locale)}</a>` : ''}</td>` : ''}
              </tr>`;
  }).join('\n              ');

  return `<div class="availability-release reveal-soft">
          <div class="availability-release-stats" aria-label="${t('aria.currentReleaseSummary', locale)}">
            <div><span>${t('availability.availableHomes', locale)}</span><strong>${openUnits.length}</strong></div>
            <div><span>${t('cinematic.startingPrice', locale)}</span><strong>${esc(localizedUnitPrice(availability.startingPrice, locale) || project.hero?.startingPrice || '')}</strong></div>
            <div><span>${t('availability.priceRange', locale)}</span><strong>${esc(localizedPriceRange(availability.priceRange, locale))}</strong></div>
            <div><span>${t('availability.checked', locale)}</span><strong>${esc(localizeMonthDate(availability.checkedDate, locale) || '')}</strong></div>
          </div>
          <details class="availability-disclosure">
            <summary>
              <span>${t('availability.viewAll', locale, { count: openUnits.length })}</span>
              <span class="availability-summary-icon" aria-hidden="true">+</span>
            </summary>
            ${filters}
            ${cardGrid || `<div class="availability-table-wrap">
              <table class="availability-table">
                <caption class="sr-only">${t('availability.tableCaption', locale, { project: esc(project.name) })}</caption>
                <thead><tr><th scope="col">${t('availability.reference', locale)}</th>${hasFloor ? `<th scope="col">${floorHeading}</th>` : ''}<th scope="col">${t('availability.bedrooms', locale)}</th>${hasSize ? `<th scope="col">${sizeHeading}</th>` : ''}<th scope="col">${t('availability.price', locale)}</th><th scope="col">${t('availability.status', locale)}</th>${hasFloorplans ? `<th scope="col">${t('availability.floorplan', locale)}</th>` : ''}</tr></thead>
                <tbody>
              ${rows}
                </tbody>
              </table>
            </div>`}
          </details>
          ${renderAvailabilitySiteMaps(availability, locale)}
          <p class="availability-source-note">${esc(availability.sourceNote || '')}</p>
        </div>`;
}

function mapLabelLines(html = 'Project<br>Area') {
  return String(html)
    .split(/<br\s*\/?>/i)
    .map((part) => part.replace(/<[^>]*>/g, '').trim())
    .filter(Boolean)
    .slice(0, 2);
}

// Indicative Costa del Sol positions, west to east, tuned against the
// coast/road paths below (which already span the full canvas). Not
// geodetically precise -- this is a stylised orientation map, not a
// survey -- but the relative order and spacing is real, so a project's
// marker actually lands on the correct side of its neighbours instead of
// every project sharing one hardcoded position (see history of this file
// for the Cancelada Park bug this replaces).
const MAP_LANDMARKS = {
  casares: { x: 60, y: 320, label: 'Casares' },
  estepona: { x: 150, y: 295, label: 'Estepona' },
  newGoldenMile: { x: 310, y: 278, label: 'New Golden Mile', key: 'map.newGoldenMile' },
  sanPedro: { x: 420, y: 268, label: 'San Pedro' },
  benahavis: { x: 460, y: 145, label: 'Benahavís' },
  puertoBanus: { x: 560, y: 255, label: 'Puerto Banús' },
  nuevaAndalucia: { x: 600, y: 165, label: 'Nueva Andalucía' },
  goldenMile: { x: 680, y: 233, label: 'Golden Mile', key: 'map.goldenMile' },
  marbellaCentre: { x: 800, y: 218, label: 'Marbella Centre', key: 'map.marbellaCentre' },
  marbellaEast: { x: 950, y: 195, label: 'Marbella East', key: 'map.marbellaEast' },
  mijasFuengirola: { x: 1020, y: 205, label: 'Fuengirola' },
  benalmadena: { x: 1050, y: 185, label: 'Benalmádena' },
  torremolinos: { x: 1066, y: 176, label: 'Torremolinos' },
  malagaAirport: { x: 1080, y: 165, label: 'Málaga Airport', key: 'map.malagaAirport' }
};

function mapLandmarkLabel(point, locale) {
  return point.key ? t(point.key, locale) : point.label;
}

// Context landmarks shown on every map for orientation, unless the
// project's own marker sits on (or very close to) one of them.
const MAP_CONTEXT_ORDER = ['estepona', 'puertoBanus', 'marbellaCentre', 'malagaAirport'];

// Below this pixel distance (in the map's 1200x620 coordinate space) a
// context dot's label would overlap the main project marker's glow and
// label, so it's dropped instead of rendered on top of it.
const MAP_CONTEXT_MIN_DISTANCE = 170;

function mapDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function resolveMapArea(project) {
  const key = project.location?.mapArea;
  if (key && MAP_LANDMARKS[key]) return key;
  return 'marbellaCentre';
}

// The second map label line falls back to hero.location when mapLabelHtml
// carries no <br>. For a project whose label already reads "Area, Town"
// that fallback is the *same* string, which rendered the location twice
// under the marker. Drop the second line when it repeats the first.
function sameMapLine(a, b) {
  const norm = (value) => String(value).toLowerCase().replace(/[\s,._-]+/g, ' ').trim();
  return norm(a) === norm(b);
}

function locationMap(project, locale = DEFAULT_LOCALE) {
  const [mapLineOne = project.name, mapLineTwoRaw = project.hero?.location || 'Costa del Sol'] = mapLabelLines(project.location?.mapLabelHtml);
  const mapLineTwo = sameMapLine(mapLineOne, mapLineTwoRaw) ? '' : mapLineTwoRaw;
  const titleId = `${project.slug}-map-title`;
  const descId = `${project.slug}-map-desc`;

  const areaKey = resolveMapArea(project);
  const marker = MAP_LANDMARKS[areaKey];
  const context = MAP_CONTEXT_ORDER
    .filter((key) => key !== areaKey)
    .filter((key) => mapDistance(MAP_LANDMARKS[key], marker) >= MAP_CONTEXT_MIN_DISTANCE)
    .slice(0, 3);
  const contextNodes = context.map((key, index) => {
    const point = MAP_LANDMARKS[key];
    const muted = index !== 0;
    const anchorEnd = point.x > marker.x;
    return `<g class="map-node${muted ? ' map-node-muted' : ''}" transform="translate(${point.x} ${point.y})">
                <circle r="${muted ? 5 : 6}"/>
                <text x="${anchorEnd ? -12 : 16}" y="${muted ? 4 : -18}"${anchorEnd ? ' text-anchor="end"' : ''}>${esc(mapLandmarkLabel(point, locale))}</text>
              </g>`;
  }).join('\n              ');

  return `<div class="location-map-card">
            <svg class="location-map-svg" viewBox="0 0 1200 620" role="img" aria-labelledby="${esc(titleId)} ${esc(descId)}" focusable="false">
              <title id="${esc(titleId)}">${esc(project.name)} location map</title>
              <desc id="${esc(descId)}">${esc(t('map.indicativeDesc', locale, {
                project: project.name,
                location: project.hero?.location || project.location?.mapLabelPlain || 'Costa del Sol',
                context: context
                  .map((key) => mapLandmarkLabel(MAP_LANDMARKS[key], locale))
                  .join(t('map.listSeparator', locale)),
              }))}</desc>
              <defs>
                <linearGradient id="mapSeaGradient" x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0" stop-color="#BFDCE0"/>
                  <stop offset="1" stop-color="#5C8E98"/>
                </linearGradient>
                <radialGradient id="mapProjectGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0" stop-color="#A8834A" stop-opacity="0.34"/>
                  <stop offset="0.58" stop-color="#A8834A" stop-opacity="0.12"/>
                  <stop offset="1" stop-color="#A8834A" stop-opacity="0"/>
                </radialGradient>
                <filter id="mapSoftShadow" x="-30%" y="-30%" width="160%" height="160%">
                  <feDropShadow dx="0" dy="16" stdDeviation="18" flood-color="#2F2417" flood-opacity="0.14"/>
                </filter>
              </defs>
              <rect class="map-paper" width="1200" height="620"/>
              <path class="map-hills" d="M0 400 C180 372 330 394 470 366 C650 332 810 348 1010 296 C1090 276 1150 256 1200 232 L1200 0 L0 0 Z"/>
              <path class="map-sea" d="M0 400 C180 372 330 394 470 366 C650 332 810 348 1010 296 C1090 276 1150 256 1200 232 L1200 620 L0 620 Z"/>
              <path class="map-coast" d="M0 400 C180 372 330 394 470 366 C650 332 810 348 1010 296 C1090 276 1150 256 1200 232"/>
              <path class="map-road map-road-secondary" d="M100 210 C270 176 425 182 585 156 C775 126 940 114 1115 74"/>
              <text x="140" y="188" class="map-road-label">AP-7</text>
              <path class="map-road map-road-main" d="M95 300 C245 272 390 282 535 258 C695 232 845 214 1098 168"/>
              <text x="850" y="248" class="map-road-label">${esc(t('map.a7CoastRoad', locale))}</text>
              ${contextNodes}
              <g class="map-marker" transform="translate(${marker.x} ${marker.y})" filter="url(#mapSoftShadow)">
                <circle class="map-marker-glow" r="58"/>
                <circle class="map-marker-disc" r="34"/>
                <circle class="map-marker-dot" r="5"/>
              </g>
              <text class="map-project-label" x="${marker.x}" y="${marker.y + 62}" text-anchor="middle">
                <tspan x="${marker.x}">${esc(mapLineOne)}</tspan>${mapLineTwo ? `
                <tspan x="${marker.x}" dy="18">${esc(mapLineTwo)}</tspan>` : ''}
              </text>
              <text class="map-water-label" x="150" y="502">${esc(t('map.mediterraneanSea', locale))}</text>
              <text class="map-note" x="60" y="52">${esc(t('map.indicativeLocation', locale))}</text>
            </svg>
            <div class="map-legend" aria-hidden="true">
              <span><i class="legend-pin"></i> ${esc(t('map.legendProjectArea', locale))}</span>
              <span><i class="legend-road"></i> ${esc(t('map.legendCoastalAccess', locale))}</span>
              <span><i class="legend-sea"></i> ${esc(t('map.legendMediterranean', locale))}</span>
            </div>
          </div>`;
}

function whatsappHref(project) {
  const rawNumber = project.contact?.whatsappNumber || '46707576709';
  const number = String(rawNumber).replace(/[^\d]/g, '');
  const message = project.contact?.whatsappMessage || `Hello Nueva Living, I would like to speak with an advisor about ${project.name}.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function advisorAction(project, label = 'Speak With Advisor') {
  return `<a class="btn project-btn ghost" href="${esc(whatsappHref(project))}" target="_blank" rel="noopener" data-whatsapp-advisor data-project="${esc(project.name)}" data-intent="speak with an advisor">${esc(label)}</a>`;
}

// The advisor card above the enquiry form: a named person, and a way in that
// takes one tap. Each chip carries a key, not a sentence -- the WhatsApp text
// is assembled in liora-conversion.js, in English, because that is the language
// the advisor reads the message in on every locale of the site.
function renderAdvisorCard(project, locale) {
  const chip = (group, key, label) => `<button type="button" class="advisor-chip" data-advisor-group="${group}" data-advisor-key="${key}" aria-pressed="false">${t(label, locale)}</button>`;
  return `<aside class="advisor-card reveal-soft" data-advisor-card aria-labelledby="advisor-heading">
          <img class="advisor-photo" src="${rootPrefix(locale)}assets/liora/team/sasan-raftari-founder-compact.jpg" width="646" height="898" alt="${t('advisor.photoAlt', locale)}" loading="lazy" decoding="async">
          <div class="advisor-body">
            <p class="advisor-role">Sasan Raftari &middot; ${t('advisor.role', locale)}</p>
            <h3 id="advisor-heading">${t('advisor.heading', locale)}</h3>
            <p class="advisor-copy">${t('advisor.copy', locale)}</p>
            <div class="advisor-group" role="group" aria-label="${t('advisor.purposeLabel', locale)}">
              <span class="advisor-group-label">${t('advisor.purposeLabel', locale)}</span>
              ${chip('purpose', 'live', 'advisor.purpose.live')}${chip('purpose', 'holiday', 'advisor.purpose.holiday')}${chip('purpose', 'invest', 'advisor.purpose.invest')}
            </div>
            <div class="advisor-group" role="group" aria-label="${t('advisor.budgetLabel', locale)}">
              <span class="advisor-group-label">${t('advisor.budgetLabel', locale)}</span>
              ${chip('budget', '1', 'advisor.budget.1')}${chip('budget', '2', 'advisor.budget.2')}${chip('budget', '3', 'advisor.budget.3')}
            </div>
            <a class="btn project-btn advisor-cta" href="${esc(whatsappHref(project))}" target="_blank" rel="noopener" data-whatsapp-advisor data-project="${esc(project.name)}" data-intent="speak with an advisor">${t('advisor.cta', locale)}</a>
          </div>
        </aside>`;
}

function normaliseCardList(items = []) {
  return Array.isArray(items) ? items.filter(Boolean).map(String) : [];
}

// Pin position for the map view. Only a real coordinate pair is emitted: a
// project without one stays in the list and is simply not drawn, rather than
// being placed somewhere plausible. Five decimals is about a metre.
function cardCoordinateAttrs(project) {
  const site = project.location?.site;
  if (!Array.isArray(site) || site.length !== 2) return '';
  const [lat, lng] = site.map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return '';
  return ` data-lat="${lat.toFixed(5)}" data-lng="${lng.toFixed(5)}"`;
}

function discoveryAttr(name, items = []) {
  const value = normaliseCardList(items).join('|');
  return value ? attr(name, value) : '';
}

function priceNumber(value = '') {
  const numeric = String(value).replace(/[^\d]/g, '');
  return numeric ? Number(numeric) : '';
}

function completionRank(value = '') {
  const str = String(value);
  const quarter = str.match(/Q([1-4])\s*(20\d{2})/i);
  if (quarter) return `${quarter[2]}-${quarter[1]}`;
  const year = str.match(/20\d{2}/);
  return year ? `${year[0]}-4` : '';
}

function renderDiscoveryTags(tags = []) {
  return normaliseCardList(tags).slice(0, 5).map((tag) => `<span>${esc(tag)}</span>`).join('');
}


const NEXT_STEPS_ICONS = [
  '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
  '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="7" height="16" rx="1"/><rect x="14" y="4" width="7" height="16" rx="1"/></svg>',
  '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>',
  '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11.5 14.5 15.5 9.5"/></svg>',
];

function renderTimelineItems(items = []) {
  return items.map(([step, title, body], index) => `<article class="timeline-item reveal-soft">
            <span class="timeline-hex">${NEXT_STEPS_ICONS[index % NEXT_STEPS_ICONS.length]}</span>
            <span class="timeline-num">${esc(step)}</span>
            <h3>${esc(title)}</h3>
            <p>${esc(body)}</p>
          </article>`).join('\n          ');
}

function nav(project, locale = DEFAULT_LOCALE) {
  const p = rootPrefix(locale);
  const outputPath = project?.output || 'developments.html';
  const switcher = renderLanguageSwitcher(outputPath, locale);
  return `<nav class="site-nav">
    <div class="nav-links nav-links-left">
      <a href="${p}${localizedPath('developments.html', locale)}">${t('nav.developments', locale)}</a>
      ${renderAreasMenu(locale, p)}
      <a href="${p}${localizedPath('about.html', locale)}">${t('nav.about', locale)}</a>
    </div>
    <a class="nav-logo" href="${p}${localizedPath('index.html', locale)}" aria-label="${t('nav.home', locale)}">
      <img class="nav-wordmark" src="${p}assets/liora/brand/nueva-living-hero-logo-transparent.png?v=7" alt="Nueva Living" width="420" height="100">
      <span class="nav-wordmark-text" aria-hidden="true">Nueva Living</span>
    </a>
    <div class="nav-links nav-links-right">
      ${renderGuidesMenu(locale, p)}
      <a href="${p}${localizedPath('contact.html', locale)}">${t('nav.contactUs', locale)}</a>
      <span class="nav-divider" aria-hidden="true"></span>
      ${switcher}
      <a class="nav-social" href="https://www.instagram.com/nuevaliving" target="_blank" rel="noopener" aria-label="Instagram"><svg class="nav-social-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.2"/><circle cx="12" cy="12" r="4.1"/><circle cx="17.35" cy="6.65" r="1.15" fill="currentColor" stroke="none"/></svg></a>
      <a class="nav-social" href="https://www.facebook.com/nuevaliving" target="_blank" rel="noopener" aria-label="Facebook"><svg class="nav-social-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.2"/><path transform="translate(2.69 3.28) scale(0.705)" d="M14.6 21.5v-8h2.7l.4-3.1h-3.1V8.4c0-.9.25-1.5 1.55-1.5h1.65V4.1a22 22 0 0 0-2.4-.12c-2.38 0-4.01 1.45-4.01 4.12v2.3H8.7v3.1h2.69v8Z" fill="currentColor" stroke="none"/></svg></a>
    </div>
    <button class="nav-burger" type="button" aria-label="${t('nav.menu', locale)}" aria-controls="mobileMenu" aria-expanded="false">
      <span></span><span></span><span></span>
    </button>
  </nav>

  <div class="mobile-menu" id="mobileMenu">
    <a href="${p}${localizedPath('developments.html', locale)}">${t('nav.developments', locale)}</a>
    ${renderAreasMenu(locale, p)}
    <a href="${p}${localizedPath('about.html', locale)}">${t('nav.about', locale)}</a>
    ${guidesMobileLinks(locale, p)}
    <a href="${p}${localizedPath('contact.html', locale)}">${t('nav.contactUs', locale)}</a>
    ${renderDrawerActions(locale)}
    ${renderLanguageSwitcher(outputPath, locale)}
  </div>`;
}

function projectArea(project, locale = DEFAULT_LOCALE) {
  // The rules and their order live in scripts/lib/project_area.mjs, shared
  // with build_dist.mjs. This file titles the nine locale pages and that one
  // titles the English page, and when each kept its own copy of the branches
  // a project could carry two different areas.
  const rule = projectAreaRule(project);
  return { label: t(`area.${rule.key}`, locale), href: rule.href };
}
function breadcrumb(project, locale = DEFAULT_LOCALE) {
  const area = projectArea(project, locale);
  const p = rootPrefix(locale);
  return `<nav class="breadcrumb-bar" aria-label="Breadcrumb">
    <ol class="breadcrumb-list">
      <li><a href="${p}${localizedPath('developments.html', locale)}">${t('breadcrumb.developments', locale)}</a></li>
      <li><a href="${p}${localizedPath(area.href, locale)}">${area.label}</a></li>
      <li><span aria-current="page">${esc(project.shortName || project.name)}</span></li>
    </ol>
  </nav>`;
}

// The fact block goes ahead of the first thing the page says about itself: in the v2 template,
// before "The development"; on a signature page, straight after the hero. Neither hero contains a
// section of its own, so the first </section> after id="top" is the hero's. If the anchor is not
// found the build stops rather than publishing a page without it.
function withFactBrief(main, brief, isV2) {
  if (!brief) return main;
  if (isV2) {
    const at = main.indexOf('<section class="sec" id="overview"');
    if (at < 0) throw new Error('fact brief: the v2 template has no #overview section to precede');
    return `${main.slice(0, at)}${brief}\n\n  ${main.slice(at)}`;
  }
  const top = main.indexOf('id="top"');
  const end = top < 0 ? -1 : main.indexOf('</section>', top);
  if (end < 0) throw new Error('fact brief: the signature page has no hero section (id="top") to follow');
  const hero = main.slice(top, end);
  if (/<section\b/.test(hero)) throw new Error('fact brief: the signature hero holds a section of its own; place the block by hand');
  const cut = end + '</section>'.length;
  return `${main.slice(0, cut)}\n${brief}${main.slice(cut)}`;
}

function breadcrumbSchema(project, locale = DEFAULT_LOCALE) {
  const area = projectArea(project, locale);
  const p = localeMeta(locale).urlPrefix ? `${localeMeta(locale).urlPrefix}/` : '';
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: t('breadcrumb.developments', locale), item: `${siteUrl}/${p}developments.html` },
      { '@type': 'ListItem', position: 2, name: area.label, item: `${siteUrl}/${p}${area.href}` },
      { '@type': 'ListItem', position: 3, name: project.shortName || project.name, item: `${siteUrl}/${p}${project.output}` }
    ]
  };
}

// Search-facing title/meta lead with property type and area, since those
// are what buyers actually search for -- not the project's own name.
// Search results truncate around 60 characters. The full template ends
// with a " | Nueva Living" brand suffix, which on the longer property
// names -- especially in German and Russian -- pushed the part that
// actually earns the click past the cut. Drop the brand suffix when the
// title would overrun; the descriptive half is worth more than the brand,
// which already appears in the URL and breadcrumb.
const SEO_TITLE_MAX = 60;
const BRAND_SUFFIX = ' | Nueva Living';

function seoTitle(project, locale = DEFAULT_LOCALE, sourceProject = null) {
  // English uses the audited, project-name-first title (see build_dist.mjs).
  // A locale uses the title its overlay carries only when the overlay actually
  // has one -- the merged project falls back to the English title otherwise,
  // which would put English into the tag. Every other locale keeps the
  // generated pattern: publishing unreviewed translated tags is worse than a
  // generated one, so only titles that have been written and read are used.
  if (project.seo?.title && (locale === DEFAULT_LOCALE || sourceProject?.i18n?.[locale]?.seo?.title)) {
    return project.seo.title;
  }
  const area = projectArea(project, locale);
  const type = project.hero?.type || 'New Development';
  const build = (t2) => t('seo.titleTemplate', locale, { type: t2, area: area.label, name: project.shortName || project.name });

  const full = build(type);
  if (full.length <= SEO_TITLE_MAX) return full;

  // First give up the brand suffix, which the domain already conveys.
  const withoutBrand = full.endsWith(BRAND_SUFFIX) ? full.slice(0, -BRAND_SUFFIX.length) : full;
  if (withoutBrand.length <= SEO_TITLE_MAX) return withoutBrand;

  // Still long: these run over because the property type is a list --
  // "Wohnungen, Penthäuser & Gartenvillen" is 36 characters before the area
  // and the project name. Keep the first type; the rest is on the page. The
  // separator is whatever the language uses to join a list, so the
  // conjunctions are listed alongside the punctuation.
  // The conjunction is whatever joins a list in this language. Missing one
  // means the split silently returns the whole string, firstType === type, and
  // the shortening below is skipped -- which is why Polish, Dutch and
  // Norwegian titles ran to 65-67 characters while every other locale fitted.
  // Locale-keyed rather than one combined pattern: Spanish "en" means "in",
  // and a shared list would cut "Apartamentos en primera línea" at the wrong
  // word.
  const CONJUNCTIONS = {
    en: 'and', es: 'y', fr: 'et', de: 'und', ru: 'и', ar: 'و',
    nl: 'en', pl: 'i', sv: 'och', no: 'og'
  };
  const conjunction = CONJUNCTIONS[locale] || 'and';
  const firstType = type
    .split(new RegExp(`\\s*[,&]\\s*|\\s+(?:&|${conjunction})\\s+`, 'i'))[0]
    .trim();
  const strip = (value) => (value.endsWith(BRAND_SUFFIX) && value.length > SEO_TITLE_MAX
    ? value.slice(0, -BRAND_SUFFIX.length)
    : value);

  if (firstType && firstType !== type) {
    const trimmed = strip(build(firstType));
    if (trimmed.length <= SEO_TITLE_MAX) return trimmed;
  }

  // Last resort: when the project name already carries the place -- "Marbella
  // West Gardens" in Marbella -- naming the area again buys nothing but
  // characters.
  //
  // The comparison uses the area slug, not the translated label: the project
  // names stay in Latin script, so "Marbella West Gardens" never matches
  // "Марбелья" or "ماربيا" and the Russian and Arabic titles kept overrunning.
  //
  // The area comes from the shared rules table, not from discovery.area: the
  // filter files five San Pedro projects under Marbella, so a title for
  // "Nueva Alcántara" in San Pedro de Alcántara compared its name against
  // "marbella", found nothing, and kept both halves of the same place name.
  // Accents are folded before comparing, and only tokens of five letters or
  // more count, so "san" and "de" do not match half the coast.
  const name = project.shortName || project.name;
  const fold = (value) => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const foldedName = fold(name);
  const areaTokens = String(projectAreaRule(project).slug || '').split('-').filter((part) => part.length >= 5);
  const redundant = areaTokens.some((token) => foldedName.includes(token))
    || (area.label && foldedName.includes(fold(area.label).split(/[\s(]/)[0]));
  if (redundant) {
    const withoutArea = `${firstType || type} — ${name}${BRAND_SUFFIX}`;
    const trimmed = strip(withoutArea);
    if (trimmed.length <= SEO_TITLE_MAX) return trimmed;
  }
  // Nothing above fitted. A title cut off mid-word in the result loses the
  // area anyway, so drop it deliberately and keep the type and the name whole.
  // The area is still the breadcrumb, the H1 context and the schema.
  const withoutArea = strip(`${firstType || type} — ${name}${BRAND_SUFFIX}`);
  if (withoutArea.length <= SEO_TITLE_MAX) return withoutArea;
  return withoutBrand;
}

function footer(project, locale = DEFAULT_LOCALE) {
  // Locale pages resolve relative paths through <base href="../">,
  // so the footer needs no prefix of its own.
  return renderFooter(locale);
}

const TIMELINE_ICONS = {
  leaf: '<svg class="timeline-leaf" viewBox="0 0 28 28" aria-hidden="true"><path d="M6 22C7 13 13 7 22 6c-1 9-7 15-16 16Z"/><path d="M7.5 20.5 20 8" /></svg>',
  start: '<svg class="timeline-icon" viewBox="0 0 28 28" aria-hidden="true"><path d="M9 4v20" stroke-linecap="round"/><path d="M9 5 21 9.5 9 14Z" stroke-linejoin="round"/></svg>',
  construction: '<svg class="timeline-icon" viewBox="0 0 28 28" aria-hidden="true"><path d="M8 24V6" stroke-linecap="round"/><path d="M8 6 22 8" stroke-linecap="round"/><path d="M20 8v6" stroke-linecap="round"/><path d="M4 24h10" stroke-linecap="round"/></svg>',
  finish: '<svg class="timeline-icon" viewBox="0 0 28 28" aria-hidden="true"><circle cx="9" cy="14" r="4.5"/><path d="M13 14h11" stroke-linecap="round"/><path d="M19 14v4" stroke-linecap="round"/><path d="M24 14v3" stroke-linecap="round"/></svg>'
};

function renderConstructionTimeline(project, locale = DEFAULT_LOCALE) {
  const timeline = project.constructionTimeline;
  if (!timeline || !Array.isArray(timeline.points) || !timeline.points.length) return '';

  const points = timeline.points.map((point, index) => `
        <div class="timeline-point${point.milestone ? ' is-milestone' : ''}" style="transition-delay:${(index * 0.09).toFixed(2)}s">
          <span class="timeline-label">${point.milestone && point.label ? esc(point.label) : ''}</span>
          <span class="timeline-marker">${point.milestone ? `<span class="timeline-marker-ring"></span><span class="timeline-marker-core">${TIMELINE_ICONS[point.icon] || TIMELINE_ICONS.leaf}</span>` : ''}</span>
          <span class="timeline-year">${esc(point.year || '')}</span>
        </div>`).join('');

  const paymentTerms = Array.isArray(timeline.paymentTerms) ? timeline.paymentTerms : [];

  let runningPercent = 0;
  const percentTotal = paymentTerms.reduce((sum, [, value]) => {
    const match = /^([\d.]+)%/.exec(String(value).trim());
    return match ? sum + parseFloat(match[1]) : sum;
  }, 0);
  const fixedAmount = paymentTerms.find(([, value]) => !/%/.test(String(value)));

  return `    <section class="project-section construction-timeline-section" id="construction-timeline">
      <div class="project-inner timeline-head reveal-soft">
        <div>
          <span class="section-kicker">${esc(timeline.kicker || t('timeline.timeline', locale))}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${timeline.headlineHtml || `${esc(timeline.kicker || t('timeline.timeline', locale))} of <em>delivery</em>`}</h2>
        </div>
        ${timeline.copy ? `<p class="project-lead timeline-intro">${esc(timeline.copy)}</p>` : ''}
      </div>
      <div class="project-inner timeline-track reveal-soft">${points}
      </div>
${paymentTerms.length ? `      <div class="project-inner timeline-payment-terms reveal-soft">
        <div class="timeline-payment-heading">
          <span class="timeline-payment-kicker">${esc(timeline.paymentTermsLabel || t('timeline.paymentTerms', locale))}</span>
          ${percentTotal ? `<span class="timeline-payment-total">${esc(t(fixedAmount ? 'timeline.paymentSummaryWithReservation' : 'timeline.paymentSummary', locale, {
            amount: fixedAmount ? fixedAmount[1] : '',
            percent: percentTotal % 1 === 0 ? percentTotal : percentTotal.toFixed(1),
            count: paymentTerms.length - (fixedAmount ? 1 : 0)
          }))}</span>` : ''}
        </div>
        <div class="timeline-payment-grid">
          ${paymentTerms.map(([label, value, note], index) => {
            const match = /^([\d.]+)%/.exec(String(value).trim());
            if (match) runningPercent += parseFloat(match[1]);
            const runningLabel = match ? t('timeline.runningTotal', locale, { percent: runningPercent % 1 === 0 ? runningPercent : runningPercent.toFixed(1) }) : '';
            return `<div class="timeline-payment-item">
            <span class="timeline-payment-index">${String(index + 1).padStart(2, '0')}</span>
            <span class="timeline-payment-label">${esc(label)}</span>
            <strong class="timeline-payment-value">${esc(value)}</strong>
            ${note ? `<span class="timeline-payment-note">${esc(note)}</span>` : ''}
            ${runningLabel ? `<span class="timeline-payment-running">${esc(runningLabel)}</span>` : ''}
          </div>`;
          }).join('\n          ')}
        </div>
        ${timeline.paymentTermsNote ? `<p class="timeline-payment-disclaimer">${esc(timeline.paymentTermsNote)}</p>` : ''}
      </div>
` : ''}    </section>

`;
}

function renderFurniturePackages(project, locale = DEFAULT_LOCALE) {
  const section = project.furniturePackages;
  if (!section?.items?.length) return '';

  const cards = section.items.map((item) => `<article class="furniture-package-card reveal-soft">
            <h3>${esc(item.name)}</h3>
            <p>${esc(item.description)}</p>
            <strong class="furniture-package-price"><span>${t('furniture.priceFrom', locale)}</span>${esc(item.price)}</strong>
            <a class="btn ghost project-btn" href="${esc(item.pdf)}" target="_blank" rel="noopener">${t('furniture.downloadBrochure', locale)}</a>
          </article>`).join('\n          ');

  return `    <section class="project-section" id="furniture-packages">
      <div class="project-inner">
        <div class="reveal-soft">
          <span class="section-kicker">${t('section.furniturePackages', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${section.headlineHtml}</h2>
          <p class="project-lead">${esc(section.copy)}</p>
        </div>
        <div class="furniture-package-grid">
          ${cards}
        </div>
        ${section.sourceNote ? `<p class="availability-source-note">${esc(section.sourceNote)}</p>` : ''}
      </div>
    </section>

`;
}

// The developer's memoria de calidades: what the home is actually built with.
// It used to exist on these pages only as a request button in the project
// file, so a buyer comparing two developments on finishes had to hand over an
// email address to learn either one. Rendered only for projects that carry the
// document, and faithful to it: brand names are the point, since they are what
// buyers compare on, and nothing is added that the document does not say.
// A specification is mostly measurements, and a narrow screen will happily
// break "35 kg/m³" after the 35. Glue a figure to the unit or × that follows
// it, in every script the site ships, so the data never has to carry
// non-breaking spaces by hand.
const SPEC_UNIT = /(\d) (?=(?:×|mm|cm|m²|m³|m\b|kg|мм|см|м²|м³|кг|مم|سم|م²|م³|كغ))/g;
const SPEC_TIMES = / × /g;
function keepMeasuresTogether(text) {
  return text.replace(SPEC_TIMES, ' × ').replace(SPEC_UNIT, '$1 ');
}

function renderQualitySpecs(project, locale = DEFAULT_LOCALE) {
  const section = project.qualitySpecs;
  if (!section?.groups?.length) return '';

  const groups = section.groups.map((group, index) => `<details class="spec-group reveal-soft"${index === 0 ? ' open' : ''}>
            <summary>${esc(group.name)}<span class="faq-toggle-icon" aria-hidden="true"></span></summary>
            <ul>
              ${group.items.map((item) => `<li>${esc(keepMeasuresTogether(item))}</li>`).join('\n              ')}
            </ul>
          </details>`).join('\n          ');

  return `    <section class="project-section" id="quality-specifications">
      <div class="project-inner">
        <div class="section-head center reveal-soft">
          <span class="section-kicker">${t('section.qualitySpecs', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${section.headlineHtml}</h2>
          ${section.copy ? `<p class="project-lead">${esc(section.copy)}</p>` : ''}
        </div>
        <div class="spec-list">
          ${groups}
        </div>
        ${section.sourceNote ? `<p class="availability-source-note spec-source-note">${esc(section.sourceNote)}</p>` : ''}
      </div>
    </section>

`;
}

// The H1 used to be the bare project name, which tells a search engine
// nothing -- the single biggest systematic weakness the Aug 2026 audit found.
// The name stays the display line; a second, quieter line carries the search
// context (bedroom range, type, micro-location) inside the same <h1>.
//
// English uses the audited wording. Locales derive theirs from their own
// already-translated hero fields rather than shipping English into nine
// languages or machine-translating tags the audit explicitly warns against.
function heroTitleContext(project, sourceProject, locale) {
  const context = locale === DEFAULT_LOCALE
    ? sourceProject?.seo?.h1Context
    : sourceProject?.i18n?.[locale]?.seo?.h1Context;
  if (context) return esc(context);
  const parts = [project.hero?.type, project.hero?.location].filter(Boolean);
  return esc(parts.join(' \u00b7 '));
}

// The twitter card falls back from twitterDescription to description, and the
// merged project keeps the English twitterDescription when an overlay has no
// translated one -- so the untranslated field beat the translated fallback and
// twenty-one projects shipped an English twitter card on all nine locale
// pages. Only reach for the field when this locale actually translated it.
function twitterDescription(project, sourceProject, locale) {
  if (locale === DEFAULT_LOCALE) return project.twitterDescription || project.description;
  const overlay = sourceProject.i18n?.[locale] || {};
  return overlay.twitterDescription || project.description;
}



// The catalogue says which category and icon an amenity gets. The label comes
// from the amenity dictionary, which already holds all nine translations --
// the same one build_segment_pages reads, and localizedAmenity there is the
// same three lines, deliberately: one dictionary, two readers, no third copy
// of the wording.
const AMENITY_CATALOGUE = JSON.parse(
  readFileSync(path.join(process.cwd(), 'content', 'amenities-catalogue.json'), 'utf8')
).amenities;

const AMENITY_DICTIONARY = JSON.parse(
  readFileSync(path.join(process.cwd(), 'content', 'i18n', 'amenities.json'), 'utf8')
);

// The second line on an amenity card. Definitional on purpose: it says what
// the thing is, never how many of it you get or where it sits, because a count
// or a location is true on one project and false on the next. "Aerothermal
// system -- heating, cooling and hot water" holds everywhere; "one space per
// home" would not.
//
// Not every amenity has one. The long values carry their own qualifier in the
// name -- "Communal outdoor pool with saline chlorination" needs no second
// line -- so the card renders without it and the grid is built to take that.
const AMENITY_DESCRIPTIONS = JSON.parse(
  readFileSync(path.join(process.cwd(), 'content', 'i18n', 'amenity-descriptions.json'), 'utf8')
);

function amenityDescription(amenity, locale) {
  const entry = AMENITY_DESCRIPTIONS[amenity];
  if (!entry) return '';
  return entry[locale] || entry[DEFAULT_LOCALE] || '';
}

function translateAmenity(amenity, locale) {
  const titleCase = (value) => value.replace(/(^|[\s-])[a-z]/g, (c) => c.toUpperCase());
  if (locale === DEFAULT_LOCALE) return titleCase(amenity);
  return AMENITY_DICTIONARY[amenity]?.[locale] || titleCase(amenity);
}

// The amenities grid. What a project has, in its own words.
//
// The label is the amenity string from crm.amenities, which
// content/i18n/amenities.json already translates, so nothing here needs a new
// translation. The category and the icon come from
// content/amenities-catalogue.json and are structural.
//
// Cards are grouped by category in a fixed order rather than left in the order
// the CRM happens to list them, so the numbering runs down the same kinds of
// thing on every project and the reader can scan by group.
const AMENITY_CATEGORY_ORDER = ['wellness', 'outdoors', 'everyday', 'services'];

function renderAmenities(project, locale) {
  const list = project.crm?.amenities || [];
  if (!list.length) return '';
  const seen = new Set();
  const cards = [];
  for (const category of AMENITY_CATEGORY_ORDER) {
    for (const name of list) {
      if (seen.has(name)) continue;
      const entry = AMENITY_CATALOGUE[name];
      if (!entry || entry.category !== category) continue;
      seen.add(name);
      cards.push({ name, category, icon: entry.icon });
    }
  }
  // Anything the catalogue does not know still gets a card rather than being
  // dropped. The audit fails the build on it, so this only ever runs locally.
  for (const name of list) {
    if (!seen.has(name)) cards.push({ name, category: 'services', icon: 'sparkles' });
  }
  if (!cards.length) return '';

  const rows = cards.map((card, i) => `          <li class="amenity-card reveal-soft">
            <span class="amenity-mark">${amenityIcon(card.icon)}</span>
            <div class="amenity-body">
              <span class="amenity-index">${String(i + 1).padStart(2, '0')} &middot; ${esc(t(`amenities.category.${card.category}`, locale))}</span>
              <h3 class="amenity-name">${esc(translateAmenity(card.name, locale))}</h3>${(() => {
                const note = amenityDescription(card.name, locale);
                return note ? `
              <p class="amenity-note">${esc(note)}</p>` : '';
              })()}
            </div>
          </li>`).join('\n');

  return `    <section class="project-section" id="amenities">
      <div class="project-inner">
        <div class="section-head reveal-soft">
          <span class="section-kicker">${t('section.amenities', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${t('amenities.headlineHtml', locale)}</h2>
        </div>
        <ul class="amenity-grid">
${rows}
        </ul>
      </div>
    </section>
`;
}

// The enquiry form, shared by the standard project page and the signature
// template so the two cannot drift apart: same fields, same consent wording,
// same hidden project context.
function renderEnquiryForm(project, locale) {
  return `<form class="enquiry-card reveal-soft" id="projectForm" name="project-material-request" method="POST" data-crm-lead action="/.netlify/functions/nueva-lead"><input type="text" name="honeypot" tabindex="-1" autocomplete="off" aria-hidden="true" style="display:none">

          <input type="hidden" name="subject" data-remove-prefix value="Nueva Living enquiry - ${esc(project.name)}">

          <input type="hidden" id="f-project" name="project" value="${esc(project.name)}">
          <input type="hidden" name="preferred_area" value="${esc(project.hero?.location || '')}">
          <input type="hidden" name="property_type_interest" value="${esc(project.hero?.type || '')}">
          <input type="hidden" name="budget_range" value="${esc(project.hero?.startingPrice || '')}">
          <div class="form-grid">
            <div class="field">
              <label for="f-first-name">${t('form.firstName', locale)}</label>
              <input id="f-first-name" name="first_name" type="text" autocomplete="given-name" placeholder="${t('form.firstName', locale)}" required>
            </div>
            <div class="field">
              <label for="f-last-name">${t('form.lastName', locale)}</label>
              <input id="f-last-name" name="last_name" type="text" autocomplete="family-name" placeholder="${t('form.lastName', locale)}" required>
            </div>
            <div class="field">
              <label for="f-email">${t('form.email', locale)}</label>
              <input id="f-email" name="email" type="email" autocomplete="email" placeholder="your@email.com" required>
            </div>
            <div class="field">
              <label for="f-phone">${t('form.phone', locale)}</label>
              <input id="f-phone" name="phone" type="tel" autocomplete="tel" placeholder="${t('form.phonePlaceholder', locale)}">
            </div>
            <div class="field full">
              <label for="f-msg">${t('form.message', locale)}</label>
              <textarea id="f-msg" name="message">${esc(project.enquiry.message)}</textarea>
            </div>
            <label class="consent-row field full" for="f-consent">
              <input id="f-consent" name="consent" type="checkbox" required>
              <span>${t('form.consentContact', locale)}</span>
            </label>
            <label class="consent-row field full" for="f-marketing-opt-in">
              <input id="f-marketing-opt-in" name="marketing_opt_in" type="checkbox">
              <span>${t('form.consentMarketing', locale)}</span>
            </label>
          </div>
          <div class="form-submit" style="margin-top:26px;">
            <button type="submit" class="btn project-btn">${t('form.submitRequest', locale)}</button>
            <span class="form-note">${esc(project.enquiry.note)}</span>
          </div>
        </form>`;
}

// The affordability calculator, shared by the old project layout and the template page (where it
// sits folded beside the payment schedule). liora-calculator.js binds to [data-calculator].
function renderCalculatorPanel(locale, calculatorSeedPrice) {
  return `        <div class="calculator-panel reveal-soft" data-calculator>
          <div class="calculator-inputs">
            <div class="calculator-field calculator-field--dual">
              <div class="calculator-field-label"><span id="calc-price-label">${t('calculator.purchasePrice', locale)}</span><em data-calc-price-readout>&euro;0</em></div>
              <input type="range" data-calc-price-range aria-labelledby="calc-price-label" min="150000" max="3000000" step="5000" value="${esc(calculatorSeedPrice)}">
              <input type="number" data-calc-price aria-labelledby="calc-price-label" value="${esc(calculatorSeedPrice)}" min="0" step="1000" class="calculator-field-number">
            </div>
            <div class="calculator-field calculator-field--dual">
              <div class="calculator-field-label"><span id="calc-deposit-label">${t('calculator.deposit', locale)}</span><em data-calc-deposit-readout>30% &middot; &euro;0</em></div>
              <input type="range" data-calc-deposit aria-labelledby="calc-deposit-label" min="10" max="100" step="5" value="30">
              <em class="calculator-field-hint">${t('calculator.depositHint', locale)}</em>
            </div>
            <div class="calculator-field calculator-field--dual">
              <div class="calculator-field-label"><span id="calc-term-label">${t('calculator.mortgageTerm', locale)}</span><em data-calc-term-readout>25 ${t('common.years', locale)}</em></div>
              <input type="range" data-calc-term aria-labelledby="calc-term-label" min="5" max="35" step="1" value="25">
            </div>
            <div class="calculator-field calculator-field--split">
              <label>
                <span>${t('calculator.interestRate', locale)}</span>
                <div class="calculator-input-suffix">
                  <input type="number" data-calc-rate value="3.2" min="0" max="15" step="0.1">
                  <span class="calculator-input-suffix-label">%</span>
                </div>
              </label>
              <div class="calculator-rate-toggle" data-calc-rate-toggle role="group" aria-label="${t('calculator.rateType', locale)}">
                <button type="button" class="is-active" data-rate-type="fixed">${t('calculator.fixed', locale)}</button>
                <button type="button" data-rate-type="variable">${t('calculator.variable', locale)}</button>
              </div>
            </div>
            <label class="calculator-field">
              <span>${t('calculator.taxesAndCosts', locale)}</span>
              <div class="calculator-input-suffix">
                <input type="number" data-calc-costs value="10" min="0" max="20" step="0.5">
                <span class="calculator-input-suffix-label">%</span>
              </div>
              <em class="calculator-field-hint">${t('calculator.taxesHint', locale)}</em>
            </label>
          </div>
          <div class="calculator-results">
            <div class="calculator-result calculator-result--highlight"><span>${t('calculator.estimatedMonthly', locale)}</span><strong data-calc-monthly>&euro;0</strong></div>
            <div class="calculator-result calculator-result--secondary"><span>${t('calculator.cashWithoutMortgage', locale)}</span><strong data-calc-total-property>&euro;0</strong></div>
            <div class="calculator-result calculator-result--secondary"><span>${t('calculator.cashWithMortgage', locale)}</span><strong data-calc-cash-with-mortgage>&euro;0</strong></div>
            <div class="calculator-breakdown-bar" data-calc-bar>
              <span class="calculator-bar-segment calculator-bar-segment--deposit" data-calc-bar-deposit></span>
              <span class="calculator-bar-segment calculator-bar-segment--principal" data-calc-bar-principal></span>
              <span class="calculator-bar-segment calculator-bar-segment--interest" data-calc-bar-interest></span>
            </div>
            <div class="calculator-bar-legend">
              <span><i class="calculator-bar-segment--deposit"></i>${t('calculator.deposit', locale)}</span>
              <span><i class="calculator-bar-segment--principal"></i>${t('calculator.legendPrincipal', locale)}</span>
              <span><i class="calculator-bar-segment--interest"></i>${t('calculator.legendInterest', locale)}</span>
            </div>
            <div class="calculator-result-grid">
              <div class="calculator-result"><span>${t('calculator.deposit', locale)}</span><strong data-calc-deposit-amount>&euro;0</strong></div>
              <div class="calculator-result"><span>${t('calculator.resultLoan', locale)}</span><strong data-calc-loan>&euro;0</strong></div>
              <div class="calculator-result"><span>${t('calculator.resultFinanced', locale)}</span><strong data-calc-financed-pct>0%</strong></div>
              <div class="calculator-result"><span>${t('calculator.resultTotalInterest', locale)}</span><strong data-calc-total-interest>&euro;0</strong></div>
              <div class="calculator-result"><span>${t('calculator.taxesAndCosts', locale)}</span><strong data-calc-costs-amount>&euro;0</strong></div>
            </div>
          </div>
        </div>`;
}

function renderProject(sourceProject, locale = DEFAULT_LOCALE) {
  const project = localizeProject(sourceProject, locale);
  const rtl = isRtl(locale);
  const p = rootPrefix(locale);
  const isSignature = sourceProject.template === 'signature';
  // Two layouts share the template: the olive editorial column of Armani, and
  // the blue-and-white majolica page of Design Hills.
  const isMajolica = isSignature && sourceProject.signature?.layout === 'majolica';
  // ...and a third, aubergine and sand, for Tyrian.
  const isTyrian = isSignature && sourceProject.signature?.layout === 'tyrian';
  const isMarea = isSignature && sourceProject.signature?.layout === 'marea';
  const isVersace = isSignature && sourceProject.signature?.layout === 'versace';
  const isTierraViva = isSignature && sourceProject.signature?.layout === 'tierraviva';
  const isBentley = isSignature && sourceProject.signature?.layout === 'bentley';
  const isV2 = !isSignature;
  const heroImage = image(project, 'hero');
  const architectureImage = image(project, 'architecture');
  const lifestyleImage = image(project, 'lifestyle');
  // A project only gets the real map once its plot coordinate has been routed
  // by build_location_maps.mjs. Until then it keeps the stylised SVG map, so
  // this cannot blank out the location section on a project without geo data.
  const liveLocationMap = hasLiveLocationMap(project.slug);
  // The signature template shows the film in its own section, so the gallery
  // must not carry a second copy of it (two players would also fight over the
  // one [data-project-video] hook the page script binds).
  const projectMedia = renderProjectMedia(
    isSignature ? { ...project, media: { ...project.media, video: undefined } } : project,
    locale
  );
  const constructionTimeline = renderConstructionTimeline(project, locale);
  const furniturePackagesSection = renderFurniturePackages(project, locale);
  const qualitySpecsSection = renderQualitySpecs(project, locale);
  const layoutSpinsSection = renderLayoutSpins(project, sourceProject, locale);
  const walkthroughSection = renderWalkthrough(project, locale);
  const availabilityRelease = renderAvailabilityRelease(project, locale);
  const hasPublishedAvailability = Boolean(project.availability?.units?.length);
  const hasFloorplans = Boolean(project.availability?.units?.some((unit) => unit.floorplan));
  // Every unit already carries its own downloadable floorplan (visible right
  // in the availability section), so the generic "Request Floorplans" row in
  // Project Info would just be asking the visitor to request something they
  // can already see -- drop it rather than leave a dead-end CTA next to a
  // section that already delivers.
  const allUnitsHaveFloorplans = Boolean(project.availability?.units?.length)
    && project.availability.units.every((unit) => unit.floorplan);
  const availabilityBrowseAction = hasPublishedAvailability
    ? actionLink(t('cta.viewAvailableHomes', locale), '#availability')
    : actionLink(t('common.onRequest', locale));
  const availabilityEnquiryAction = actionLink(
    hasPublishedAvailability ? t('cta.askAboutAHome', locale) : t('common.onRequest', locale)
  );
  const facts = [
    [t('common.location', locale), project.hero.location],
    [t('cinematic.startingPrice', locale), project.hero.startingPrice],
    [t('common.propertyType', locale), project.hero.type],
    [t('common.delivery', locale), project.hero.delivery]
  ];
  const quickFactItems = mergedProjectFacts(project, sourceProject);
  const why = project.why || {
    headlineHtml: `Why ${esc(project.shortName || project.name)} <em>matters</em>`,
    copy: project.description,
    points: []
  };
  const trustDossier = project.trustDossier || {
    headlineHtml: 'What to know <em>before you view</em>',
    copy: 'We check the important project details before a viewing or reservation.',
    cards: []
  };
  const timeline = project.timeline || {
    headlineHtml: 'What happens <em>next</em>',
    items: []
  };
  const schemaUrl = project.canonical || `https://nuevaliving.com/${project.output}`;
  const schemaPrice = project.schema?.price;
  // A project with no published price has nothing to seed the affordability calculator with, and a
  // stand-in figure would read as that project's price. Its section is left in the markup but hidden,
  // and its in-page link is dropped, until a price is supplied.
  const calculatorSeedKnown = (project.crm?.priceMin ?? project.discovery?.price ?? schemaPrice) !== undefined;
  const calculatorSeedPrice = project.crm?.priceMin ?? project.discovery?.price ?? schemaPrice ?? 500000;
  const homeOffers = unitOffers(project, sourceProject, schemaUrl);
  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: project.name,
    description: project.description,
    image: assetUrl(heroImage.src),
    '@id': `${schemaUrl}#product`,
    category: project.schema?.category || 'New development residences',
    // An AggregateOffer where the record knows a range, a single Offer where
    // it does not.
    //
    // This page renders every available unit with its own price -- 59 of them
    // on the largest -- and the structured data used to say one number, the
    // lowest. Asked what is available here and at what price, a model reading
    // the schema could only answer "from EUR 785,000" when the page itself
    // shows 785,000 to 1,314,000 across twelve homes. lowPrice stays equal to
    // schema.price, which is the figure audit_site_consistency holds against
    // the hero, the card and crm.priceMin.
    ...(schemaPrice ? {
      offers: (() => {
        const high = project.crm?.priceMax;
        const count = project.crm?.availableUnits;
        const currency = project.schema?.priceCurrency || 'EUR';
        // Some records carry schema.price as a string. Emit both bounds as
        // numbers so a reader never has to decide whether "785000" and
        // 2600000 are the same kind of thing.
        const low = Number(schemaPrice);
        if (Number.isFinite(low) && typeof high === 'number' && high > low) {
          return {
            '@type': 'AggregateOffer',
            priceCurrency: currency,
            lowPrice: low,
            highPrice: high,
            ...(typeof count === 'number' && count > 0 ? { offerCount: count } : {}),
            availability: 'https://schema.org/InStock',
            url: schemaUrl,
            // Each home on the price list, with its own price, size and bedrooms.
            ...(homeOffers.length ? { offers: homeOffers } : {})
          };
        }
        return {
          '@type': 'Offer',
          priceCurrency: currency,
          price: schemaPrice,
          availability: 'https://schema.org/InStock',
          url: schemaUrl
        };
      })()
    } : {})
  };
  // Same entity facts as every other page, from lib/brand.mjs. These used
  // to be written out again here and had already lost the address, phone
  // and logo -- Google reads structured data as an assertion about the
  // business, and 84 pages asserting a thinner version of it is worse than
  // one consistent claim.
  const agentSchema = realEstateAgentSchema(siteUrl, {
    areaServed: 'Costa del Sol',
    description: t('org.description', locale),
    slogan: t('org.slogan', locale)
  });
  // The page as a thing in its own right, which is what carries its date.
  //
  // Property pages had no WebPage node at all, so the most perishable facts on
  // the site -- prices and what is still available -- were published with
  // nothing machine-readable saying when they were last true. Asked to choose
  // between two sources, a model prefers the one that is dated. The date
  // itself is stamped in by build_dist, which is the only place that knows
  // when a page's content last actually changed.
  //
  // The page is a RealEstateListing, schema.org's WebPage for a listing: datePosted is the day the
  // project was first published (content/listing-dates.json, read once from git), and
  // dateModified is stamped by build_dist like every other page's. Its subject is the Product, and
  // where it is, the Place.
  const datePosted = LISTING_DATES[sourceProject.slug];
  const webPageSchema = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: seoTitle(project, locale, sourceProject),
    description: project.seoDescription || project.description,
    // This language's own address: an assistant answering in Swedish should link the Swedish page.
    url: locale === DEFAULT_LOCALE || !project.canonical ? schemaUrl
      : project.canonical.replace('nuevaliving.com/', `nuevaliving.com/${localeMeta(locale).urlPrefix}/`),
    inLanguage: localeMeta(locale).htmlLang,
    ...(datePosted ? { datePosted } : {}),
    isPartOf: { '@type': 'WebSite', name: 'Nueva Living', url: siteUrl },
    primaryImageOfPage: assetUrl(heroImage.src),
    publisher: { '@id': organizationId(siteUrl) },
    mainEntity: { '@id': `${schemaUrl}#product` },
    contentLocation: placeNode(project, sourceProject, schemaUrl)
  };

  // The template page answers the project's own questions; the general buying questions live in
  // the buying guides, where they are not repeated 125 times.
  const faqs = isV2 ? v2Faqs(sourceProject, project) : [...defaultFaqs(locale), ...(project.faq || [])];
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(([question, answer]) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer }
    }))
  };
  const pageTitle = seoTitle(project, locale, sourceProject);
  const localeMetaInfo = localeMeta(locale);
  const canonicalHref = project.canonical
    ? (locale === DEFAULT_LOCALE ? project.canonical : project.canonical.replace('nuevaliving.com/', `nuevaliving.com/${localeMetaInfo.urlPrefix}/`))
    : '';

  const signatureMain = isMarea
    ? renderMareaMain({
      project,
      sourceProject,
      locale,
      faqs,
      projectMedia,
      helpers: {
        esc, t, pictureTag, actionLink, ghostAction,
        whatsappHref, renderLocationCard, renderEnquiryForm, liveLocationMap,
        floorplanThumb, responsiveThumb
      }
    })
    : isBentley
    ? renderBentleyMain({
      project,
      sourceProject,
      locale,
      faqs,
      projectMedia,
      helpers: {
        esc, t, pictureTag, actionLink, ghostAction,
        whatsappHref, renderLocationCard, renderEnquiryForm, liveLocationMap,
        floorplanThumb, responsiveThumb,
        localizedUnitFloor, localizedUnitBedrooms, localizedUnitPrice, localizedUnitSize
      }
    })
    : isVersace
    ? renderVersaceMain({
      project,
      sourceProject,
      locale,
      faqs,
      projectMedia,
      helpers: {
        esc, t, pictureTag, actionLink, ghostAction,
        whatsappHref, renderLocationCard, renderEnquiryForm, liveLocationMap,
        floorplanThumb, responsiveThumb,
        localizedUnitFloor, localizedUnitBedrooms, localizedUnitPrice, localizedUnitSize
      }
    })
    : isTierraViva
    ? renderTierraVivaMain({
      project,
      sourceProject,
      locale,
      faqs,
      projectMedia,
      helpers: {
        esc, t, pictureTag, actionLink, ghostAction,
        whatsappHref, renderLocationCard, renderEnquiryForm, liveLocationMap,
        floorplanThumb, responsiveThumb,
        localizedUnitFloor, localizedUnitBedrooms, localizedUnitPrice, localizedUnitSize
      }
    })
    : isTyrian
    ? renderTyrianMain({
      project,
      sourceProject,
      locale,
      faqs,
      projectMedia,
      helpers: {
        esc, t, pictureTag, actionLink, ghostAction,
        whatsappHref, renderLocationCard, renderEnquiryForm, liveLocationMap,
        floorplanThumb, responsiveThumb,
        localizedUnitFloor, localizedUnitBedrooms, localizedUnitPrice
      }
    })
    : isMajolica
    ? renderMajolicaMain({
      project,
      sourceProject,
      locale,
      faqs,
      projectMedia,
      helpers: {
        esc, t, pictureTag, actionLink, ghostAction,
        whatsappHref, renderLocationCard, renderEnquiryForm, liveLocationMap,
        floorplanThumb, responsiveThumb
      }
    })
    : isSignature
    ? renderSignatureMain({
      project,
      sourceProject,
      locale,
      p,
      faqs,
      projectMedia,
      helpers: {
        esc, t, pictureTag, imageTag, actionLink, ghostAction,
        whatsappHref, renderLocationCard, renderEnquiryForm, liveLocationMap
      }
    })
    : isV2
    ? renderV2Main({
      project,
      sourceProject,
      locale,
      helpers: {
        esc, t, pictureTag, renderEnquiryForm, renderLocationCard, liveLocationMap, whatsappHref,
        localizedUnitPrice, localizedUnitFloor, localizeMonthDate, localizedPath, translateAmenity,
        amenityCategory: (name) => AMENITY_CATALOGUE[name]?.category, localizedCategory, image, PRICE_FORMAT,
        calculatorPanel: calculatorSeedKnown ? renderCalculatorPanel(locale, calculatorSeedPrice) : ''
      }
    })
    : '';
  // The section menu leads with the four things a buyer comes for -- photos,
  // where it is, what is available, what it costs and how it is paid -- and
  // keeps everything else one click away under "More". Every link stays in
  // page order; liora-property.js orders the active-section lookup by where
  // each section sits in the document, not by which group its link is in.
  const projectNavItems = [
    { href: '#overview', label: t('navInPage.overview', locale) },
    ...(project.media?.items?.length ? [{ href: '#media', label: t('navInPage.media', locale), primary: true }] : []),
    { href: '#location', label: t('navInPage.location', locale), primary: true },
    ...(constructionTimeline ? [{ href: '#construction-timeline', label: t('timeline.paymentTerms', locale), primary: true }] : []),
    { href: '#residences', label: t('navInPage.residences', locale) },
    ...(project.furniturePackages?.items?.length ? [{ href: '#furniture-packages', label: t('navInPage.furniture', locale) }] : []),
    ...(project.qualitySpecs?.groups?.length ? [{ href: '#quality-specifications', label: t('navInPage.specifications', locale) }] : []),
    ...(project.walkthrough?.floors?.length ? [{ href: '#walkthrough', label: t('navInPage.walkthrough', locale) }] : []),
    { href: '#availability', label: t('navInPage.availability', locale), primary: true },
    ...(calculatorSeedKnown ? [{ href: '#calculator', label: t('navInPage.affordability', locale) }] : []),
    ...(project.crm?.amenities?.length ? [{ href: '#amenities', label: t('navInPage.amenities', locale) }] : []),
    { href: '#why-this-project', label: t('navInPage.why', locale) },
    { href: '#architecture', label: t('navInPage.architecture', locale) },
    { href: '#lifestyle', label: t('navInPage.lifestyle', locale) },
    { href: '#faq', label: t('navInPage.faq', locale) },
    { href: '#enquire', label: t('navInPage.enquire', locale) }
  ];
  const navLink = (item) => `<a href="${item.href}">${item.label}</a>`;
  const projectNavHtml = `    <nav class="project-nav" aria-label="${t('aria.projectSections', locale)}">
      <button type="button" class="project-nav-jump" data-project-nav-jump aria-expanded="false" aria-controls="projectNavList">
        <span class="project-nav-jump-text"><span class="project-nav-jump-label">${t('navInPage.jumpTo', locale)}</span><span class="project-nav-jump-current" data-project-nav-current></span></span>
        <svg class="project-nav-jump-caret" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7l5 5 5-5"/></svg>
      </button>
      <span class="project-nav-progress" data-project-nav-progress aria-hidden="true"></span>
      <div class="project-nav-inner">
${projectNavItems.filter((item) => item.primary).map((item) => `        ${navLink(item)}`).join('\n')}
        <button type="button" class="project-nav-more" data-project-nav-more aria-expanded="false" aria-controls="projectNavMore">${t('navInPage.more', locale)}</button>
      </div>
      <div class="project-nav-panel" id="projectNavMore" data-project-nav-panel hidden>
        <div class="project-nav-panel-inner">
${projectNavItems.filter((item) => !item.primary).map((item) => `          ${navLink(item)}`).join('\n')}
        </div>
      </div>
    </nav>
`;
  const standardMain = `    <section class="project-hero" id="top">
      ${pictureTag(heroImage, 'project-hero-img', '', { priority: true, sizes: '100vw' })}
      <div class="project-hero-inner">
        <div class="hero-copy reveal-soft">
          <span class="project-eyebrow">${esc(project.hero.eyebrow)}</span>
          <h1 class="hero-title" style="--hero-title-run: ${heroTitleLongestRun(project.titleHtml)}">
            <span class="hero-title-name">${project.titleHtml}</span>
            <span class="hero-title-context">${heroTitleContext(project, sourceProject, locale)}</span>
          </h1>
          <p class="hero-positioning">${esc(project.description)}</p>
          <div class="hero-actions">
            ${availabilityBrowseAction}
            ${project.media?.items?.length ? ghostAction(t('cta.allImages', locale), '#media') : ''}
          </div>
        </div>
        <aside class="hero-facts reveal-soft" aria-label="${t('aria.projectKeyFacts', locale)}">
          ${facts.map(([label, value]) => `<div class="hero-fact"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join('\n          ')}
        </aside>
      </div>
    </section>

${projectNavHtml}

    <section class="quick-facts-band" aria-label="${t('aria.projectQuickFacts', locale)}">
      <div class="project-inner quick-facts-shell reveal-soft">
        <div class="quick-facts-grid">
          ${quickFactItems.map(([label, value]) => `<div class="quick-fact"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join('\n          ')}
        </div>
        <div class="quick-facts-actions">
${hasPublishedAvailability ? '' : `          ${availabilityBrowseAction}\n`}          ${ghostAction(t('cta.requestProjectMaterial', locale))}
        </div>
      </div>
    </section>

    <section class="project-section" id="overview">
      <div class="project-inner overview-grid overview-grid--prose">
        <div class="reveal-soft">
          <span class="section-kicker">${t('section.overview', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${project.overview.headlineHtml}</h2>
          ${project.overview.copy.map((item) => `<p class="project-lead">${esc(item)}</p>`).join('\n          ')}
        </div>
      </div>
    </section>

${projectMedia.section ? `    ${projectMedia.section}\n\n` : ''}    <section class="project-section" id="location">
      <div class="project-inner${liveLocationMap ? ' location-stack' : ' location-layout'}">
        <div class="reveal-soft">
          <span class="section-kicker">${t('section.location', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${project.location.headlineHtml}</h2>
          <p class="project-lead">${esc(project.location.copy)}</p>${liveLocationMap ? '' : `
          <div class="distance-grid" style="margin-top:32px;">
            ${pairs(project.location.distances, 'distance')}
          </div>`}
        </div>${liveLocationMap ? `
        <div class="reveal-soft">${renderLocationCard(project, locale)}
        </div>` : `
        <div class="map-panel reveal-soft" aria-label="${t('aria.indicativeLocationMap', locale, { name: esc(project.name) })}">
          ${locationMap(project, locale)}
        </div>`}
      </div>
    </section>

${constructionTimeline}    <section class="project-section" id="residences">
      <div class="project-inner">
        <div class="reveal-soft">
          <span class="section-kicker">${t('section.residences', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${project.residences.headlineHtml}</h2>
          <p class="project-lead">${esc(project.residences.copy)}</p>
        </div>
        <div class="residence-grid">
          ${project.residences.items.map((item) => `<article class="residence-card reveal-soft">
            <h3>${esc(item.name)}</h3>
            <div class="res-meta">
              ${pairs(item.meta)}
            </div>
            ${featureList(item.features)}
            ${hasFloorplans
              ? `<a class="btn ghost project-btn" href="#availability">${t('cta.viewFloorplans', locale)}</a>`
              : `<a class="btn ghost project-btn" href="#enquire" data-prefill>${t('cta.requestFloorplans', locale)}</a>`}
          </article>`).join('\n          ')}
        </div>
        <div class="inline-cta-panel reveal-soft">
          <div>
            <span class="fine-label">${t('label.privateMaterial', locale)}</span>
            <p>${t('copy.privateMaterialNote', locale)}</p>
          </div>
          <div class="inline-cta-actions">
${hasPublishedAvailability ? '' : `            ${availabilityBrowseAction}\n`}            ${ghostAction(t('cta.viewFloorplans', locale), hasFloorplans ? '#availability' : '#enquire')}
          </div>
        </div>
      </div>
    </section>

${layoutSpinsSection}${furniturePackagesSection}${qualitySpecsSection}${walkthroughSection}

    <section class="project-section" id="availability">
      <div class="project-inner">
        <div class="section-head reveal-soft">
          <span class="section-kicker">${t('section.availability', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${project.availability.headlineHtml}</h2>
          <p class="project-lead">${esc(project.availability.copy)}</p>
        </div>${project.availability.image ? `
        <figure class="project-plan reveal-soft">
          ${imageTag(project.availability.image)}
          ${project.availability.image.caption ? `<figcaption>${esc(project.availability.image.caption)}</figcaption>` : ''}
        </figure>` : ''}
${availabilityRelease ? `        ${availabilityRelease}\n` : ''}        <div class="availability-panel availability-panel--followup reveal-soft">
          <div class="availability-actions">
            ${availabilityEnquiryAction}
            ${advisorAction(project, t('cta.speakWithAdvisor', locale))}
          </div>
        </div>
      </div>
    </section>

    <section class="project-section calculator-section" id="calculator"${calculatorSeedKnown ? '' : ' hidden'}>
      <div class="project-inner">
        <div class="section-head center reveal-soft">
          <span class="section-kicker">${t('section.affordability', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${t('calculator.headlineHtml', locale)}</h2>
          <p class="body-copy">${t('calculator.intro', locale)}</p>
        </div>
${renderCalculatorPanel(locale, calculatorSeedPrice)}
      </div>
    </section>

${renderAmenities(project, locale)}
    <section class="project-section project-why" id="why-this-project">
      <div class="project-inner why-grid">
        <div class="reveal-soft">
          <span class="section-kicker">${t('section.why', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${why.headlineHtml}</h2>
          <p class="project-lead">${esc(why.copy)}</p>
        </div>
        <div class="why-groups">
          <div class="why-group reveal-soft">
            <div class="why-group-head"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg><h3>${t('why.whyItFits', locale)}</h3></div>
            <div class="why-point-grid">
              ${(why.points || []).map(([title, body]) => `<article class="why-point reveal-soft"><h3>${esc(title)}</h3><p>${esc(body)}</p></article>`).join('\n              ')}
            </div>
          </div>
          <div class="why-group reveal-soft">
            <div class="why-group-head"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/></svg><h3>${t('why.investmentCase', locale)}</h3></div>
            ${project.investment?.copy ? `<p class="why-group-note">${esc(project.investment.copy)}</p>` : ''}
            <div class="why-point-grid">
              ${(project.investment?.cards || []).map(([title, body]) => `<article class="why-point reveal-soft"><h3>${esc(title)}</h3><p>${esc(body)}</p></article>`).join('\n              ')}
            </div>
          </div>
          <div class="why-group reveal-soft">
            <div class="why-group-head"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11.5 14.5 15.5 9.5"/></svg><h3>${t('why.trustDiligence', locale)}</h3></div>
            <div class="why-point-grid">
              ${(trustDossier.cards || []).map(([title, body]) => `<article class="why-point reveal-soft"><h3>${esc(title)}</h3><p>${esc(body)}</p></article>`).join('\n              ')}
            </div>
            <p class="why-group-note">${t('why.guidesNote', locale, {
              howItWorks: `<a href="${p}${localizedPath('guide-how-buying-works.html', locale)}">${t('why.guidesHowLink', locale)}</a>`,
              offPlanVsResale: `<a href="${p}${localizedPath('guide-off-plan-vs-resale.html', locale)}">${t('why.guidesCompareLink', locale)}</a>`
            })}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="project-section dark" id="architecture">
      <div class="project-inner editorial-layout">
        <figure class="editorial-image reveal-soft">
          ${imageTag(architectureImage)}
          <figcaption class="image-caption">${esc(architectureImage.caption || t('architecture.previewFallback', locale))}</figcaption>
        </figure>
        <div class="editorial-copy reveal-soft">
          <span class="section-kicker">${t('section.architecture', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${project.architecture.headlineHtml}</h2>
          ${paragraphs(project.architecture.copy)}
          ${featureList(project.architecture.highlights)}
        </div>
      </div>
    </section>

    <section class="project-section dark" id="lifestyle">
      <div class="project-inner">
        <div class="cinema-cta reveal-soft">
          ${imageTag(lifestyleImage)}
          <div class="cinema-copy">
            <span class="section-kicker">${t('section.lifestyle', locale)}</span>
            <div class="rule"></div>
            <h2 class="section-headline">${project.lifestyle.headlineHtml}</h2>
            <p>${esc(project.lifestyle.copy)}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="project-section timeline-section" id="timeline">
      <div class="project-inner">
        <div class="section-head center reveal-soft">
          <span class="section-kicker">${t('section.timeline', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${timeline.headlineHtml}</h2>
        </div>
        <div class="project-timeline">
          ${renderTimelineItems(timeline.items)}
        </div>
      </div>
    </section>

    <section class="project-section faq-section" id="faq">
      <div class="project-inner">
        <div class="section-head center reveal-soft">
          <span class="section-kicker">${t('section.faq', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-headline">${t('faq.headlineHtml', locale)}</h2>
        </div>
        <div class="faq-list">
          ${faqs.map(([question, answer], index) => `<details class="faq-item reveal-soft"${index === 0 ? ' open' : ''}>
            <summary>${esc(question)}<span class="faq-toggle-icon" aria-hidden="true"></span></summary>
            <p>${esc(answer)}</p>
          </details>`).join('\n          ')}
        </div>
      </div>
    </section>

    <section class="project-section" id="enquire">
      <div class="project-inner">
        <div class="section-head center reveal-soft">
          <span class="label">${t('section.enquireLabel', locale)}</span>
          <div class="rule"></div>
          <h2 class="section-title">${project.enquiry.headlineHtml}</h2>
          <p class="body-copy">${esc(project.enquiry.copy)}</p>
        </div>
        ${renderAdvisorCard(project, locale)}
        ${renderEnquiryForm(project, locale)}
      </div>
    </section>`;

  return `<!doctype html>
<html lang="${localeMetaInfo.htmlLang}" dir="${localeMetaInfo.dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
${baseHrefTag(locale)}  <title>${esc(pageTitle)}</title>
  <meta name="description" content="${esc(project.seoDescription || project.description)}">
  <link rel="canonical" href="${esc(canonicalHref)}">
${hreflangLinks(sourceProject.output, siteUrl)}
  <meta property="og:title" content="${esc(pageTitle)}">
  <meta property="og:description" content="${esc(project.description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${esc(canonicalHref)}">
  <meta property="og:locale" content="${localeMetaInfo.ogLocale}">
  <meta property="og:image" content="${esc(assetUrl(heroImage.src))}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(pageTitle)}">
  <meta name="twitter:description" content="${esc(twitterDescription(project, sourceProject, locale))}">
  <meta name="twitter:image" content="${esc(assetUrl(heroImage.src))}">
  <link rel="icon" href="${p}assets/liora/liora-favicon-512.png?v=7" type="image/png" sizes="512x512">
  <link rel="icon" href="${p}assets/liora/favicon-32.png?v=7" type="image/png" sizes="32x32">
  <link rel="apple-touch-icon" href="${p}assets/liora/apple-touch-icon.png?v=7" sizes="180x180">
${fontPreloadBlock(p, locale)}
  <link rel="stylesheet" href="${p}assets/fonts/google/liora-fonts.css">
  <link rel="stylesheet" href="${p}assets/liora/liora-pages.css?v=9">
  ${isV2 ? `<link rel="stylesheet" href="${p}assets/liora/nueva-property-v2.css?v=${v2CssVersion}">` : `<link rel="stylesheet" href="${p}assets/liora/liora-property.css?v=${propertyCssVersion}">`}${rtl ? `
  <link rel="stylesheet" href="${p}assets/liora/liora-rtl.css?v=${rtlCssVersion}">` : ''}${liveLocationMap ? `
  <link rel="stylesheet" href="${p}assets/liora/nueva-location-map.css?v=${locationMapCssVersion}">
${leafletHead()}
  <script src="${p}assets/liora/nueva-location-map.js?v=${locationMapJsVersion}" defer></script>` : ''}
  <script src="${p}assets/liora/liora-property.js?v=${propertyJsVersion}" defer></script>${isMarea ? `
  <link rel="preload" href="${p}assets/fonts/google/jost-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${p}assets/liora/nueva-marea.css?v=${mareaCssVersion}">
  <script src="${p}assets/liora/nueva-marea.js?v=${mareaJsVersion}" defer></script>` : isBentley ? `
  <link rel="stylesheet" href="${p}assets/liora/nueva-bentley.css?v=${bentleyCssVersion}">
  <script src="${p}assets/liora/nueva-bentley.js?v=${bentleyJsVersion}" defer></script>` : isVersace ? `
  <link rel="preload" href="${p}assets/fonts/google/jost-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${p}assets/liora/nueva-versace.css?v=${versaceCssVersion}">
  <script src="${p}assets/liora/nueva-versace.js?v=${versaceJsVersion}" defer></script>` : isTierraViva ? `
  <link rel="preload" href="${p}assets/fonts/google/JTUSjIg1_i6t8kCHKm459WlhyyTh89Y.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${p}assets/liora/nueva-tierraviva.css?v=${tierravivaCssVersion}">
  <script src="${p}assets/liora/nueva-tierraviva.js?v=${tierravivaJsVersion}" defer></script>` : isTyrian ? `
  <link rel="preload" href="${p}assets/fonts/google/co3ZmX5slCNuHLi8bLeY9MK7whWMhyjYrEtImSqn7B6D.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${p}assets/liora/nueva-tyrian.css?v=${tyrianCssVersion}">
  <script src="${p}assets/liora/nueva-tyrian.js?v=${tyrianJsVersion}" defer></script>` : isMajolica ? `
  <link rel="preload" href="${p}assets/fonts/google/co3ZmX5slCNuHLi8bLeY9MK7whWMhyjYrEtImSqn7B6D.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${p}assets/liora/nueva-majolica.css?v=${majolicaCssVersion}">
  <script src="${p}assets/liora/nueva-majolica.js?v=${majolicaJsVersion}" defer></script>` : isSignature ? `
  <link rel="preload" href="${p}assets/fonts/google/co3bmX5slCNuHLi8bLeY9MK7whWMhyjYqXtKky2F7g.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${p}assets/fonts/google/co3ZmX5slCNuHLi8bLeY9MK7whWMhyjYrEtImSqn7B6D.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${p}assets/liora/nueva-signature.css?v=${signatureCssVersion}">
  <script src="${p}assets/liora/nueva-signature.js?v=${signatureJsVersion}" defer></script>` : ''}
  ${isV2 ? `<script src="${p}assets/liora/nueva-property-v2.js?v=${v2JsVersion}" defer></script>
  ` : ''}<script src="${p}assets/liora/liora-calculator.js?v=${calculatorJsVersion}" defer></script>
  <script type="application/ld+json">
${JSON.stringify(webPageSchema, null, 2)}
  </script>
  <script type="application/ld+json">
${JSON.stringify(productSchema, null, 2)}
  </script>
  <script type="application/ld+json">
${JSON.stringify(agentSchema, null, 2)}
  </script>
${faqs.length ? `  <script type="application/ld+json">
${JSON.stringify(faqSchema, null, 2)}
  </script>` : ''}
  <script type="application/ld+json">
${JSON.stringify(breadcrumbSchema(project, locale), null, 2)}
  </script>
</head>
<body${isV2 ? ' class="v2-page"' : isMarea ? ' class="marea-page"' : isBentley ? ' class="bentley-page"' : isTierraViva ? ' class="tierraviva-page"' : isVersace ? ' class="versace-page"' : isTyrian ? ' class="tyrian-page"' : isMajolica ? ' class="majolica-page"' : isSignature ? ' class="signature-page"' : ''}
  data-locale="${locale}"
  data-project-name="${esc(project.name)}"
  data-project-message="${esc(project.enquiry.message)}"
  data-project-sent-message="${esc(project.enquiry.sentMessage)}"
>
  ${nav(project, locale)}
  ${breadcrumb(project, locale)}

  <main${isV2 ? ' class="v2"' : isMarea ? ' class="marea-main"' : isBentley ? ' class="bentley-main"' : isTierraViva ? ' class="tierraviva-main"' : isVersace ? ' class="versace-main"' : isTyrian ? ' class="tyrian-main"' : isMajolica ? ' class="majolica-main"' : isSignature ? ' class="signature-main"' : ''}>
${isSignature || isV2 ? withFactBrief(signatureMain, renderFactBrief({ project, sourceProject, locale, isV2, esc }), isV2) : standardMain}
  </main>

${isV2 ? '' : `${projectMedia.dialog ? `  ${projectMedia.dialog}\n\n` : ''}  <div class="sticky-mobile-cta" aria-label="${t('aria.projectRequestActions', locale)}">
    <a href="#enquire" data-prefill>${hasPublishedAvailability ? t('cta.askAboutAHome', locale) : t('cta.requestAvailability', locale)}</a>
    <a href="${esc(whatsappHref(project))}" target="_blank" rel="noopener" data-whatsapp-advisor data-project="${esc(project.name)}" data-intent="speak with an advisor">${t('cta.speakWithAdvisor', locale)}</a>
  </div>`}

  ${footer(project, locale)}
  ${LANG_SWITCHER_SCRIPT}
</body>
</html>
`;
}

function projectFiles() {
  if (!existsSync(projectsDir)) return [];
  return readdirSync(projectsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(projectsDir, entry.name, 'project.json'))
    .filter((file) => existsSync(file));
}

function buildCompareCatalog(projects) {
  return projects
    .filter((project) => !project.archived)
    .map((project) => {
      const discovery = project.discovery || {};
      const crm = project.crm || {};
      return {
        slug: project.slug,
        name: project.name,
        url: project.output,
        image: assetUrl(cardImage(project).src),
        area: discovery.area || crm.area || null,
        propertyTypes: crm.propertyTypes || discovery.propertyTypes || [],
        priceMin: crm.priceMin ?? discovery.price ?? null,
        priceMax: crm.priceMax ?? null,
        bedroomsMin: crm.bedroomsMin ?? null,
        bedroomsMax: crm.bedroomsMax ?? null,
        totalUnits: crm.totalUnits ?? null,
        availableUnits: crm.availableUnits ?? null,
        // crm.constructionStatus is free text on most projects ("Off-plan on the
        // documents we hold: no construction stage..."), and the compare table
        // printed it whole. The table has room for the three stages the
        // developments filter uses, so it gets the same normalised value; a
        // value that normalises to none of them is left out rather than shown.
        constructionStatus: COMPARE_STATUSES.includes(normaliseConstructionStatus(crm.constructionStatus))
          ? normaliseConstructionStatus(crm.constructionStatus)
          : null,
        // crm.deliveryDate is set on no project, so this read null 58 times
        // out of 58 and the compare table answered "To be confirmed" for a
        // site where every project states a quarter. hero.delivery is that
        // quarter; seven projects prefix it with "Completion", which the
        // table has no room for.
        deliveryDate: crm.deliveryDate
          || (project.hero?.delivery || '').replace(/^(completion|delivery)\s+/i, '').trim()
          || null,
        location: project.hero?.location || null,
        amenities: crm.amenities || []
      };
    });
}

function buildSearchCatalog(projects) {
  return projects
    .filter((project) => !project.archived)
    .map((project) => {
      const discovery = project.discovery || {};
      const crm = project.crm || {};
      const tags = [
        ...(discovery.lifestyleTags || []),
        ...(discovery.architectureTags || []),
        ...(discovery.locationTags || []),
        ...(discovery.investmentTags || [])
      ];
      return {
        slug: project.slug,
        name: project.name,
        area: discovery.area || crm.area || null,
        propertyTypes: crm.propertyTypes || discovery.propertyTypes || [],
        priceMin: crm.priceMin ?? discovery.price ?? null,
        priceMax: crm.priceMax ?? null,
        bedroomsMin: crm.bedroomsMin ?? null,
        bedroomsMax: crm.bedroomsMax ?? null,
        constructionStatus: crm.constructionStatus || null,
        tags: [...new Set(tags)],
        description: project.description || '',
        overview: (project.overview?.copy || []).join(' '),
        why: project.why?.copy || '',
        location: project.location?.copy || '',
        distances: project.location?.distances || []
      };
    });
}

// The only property-type values anything downstream understands. The
// /developments type filter offers exactly these, the segment pages filter on
// exactly these, and the compare table looks them up in its typeMap.
//
// Half the catalogue once carried a capitalised plural form instead --
// "Apartments", "Villas" -- which matched none of the above. Fifteen of thirty
// projects were invisible to the type filter and absent from every segment
// page count. Nothing failed; the pages just quietly listed less than the site
// actually has. Same failure mode as constructionStatus below, so it gets the
// same treatment: reject it at load rather than let it render.
const PROPERTY_TYPES = ['apartment', 'penthouse', 'villa', 'townhouse', 'duplex'];

function assertPropertyTypes(project) {
  const bad = (project.crm?.propertyTypes || []).filter((type) => !PROPERTY_TYPES.includes(type));
  if (bad.length) {
    throw new Error(
      `${project.slug}: crm.propertyTypes has non-canonical value(s) ${JSON.stringify(bad)}. `
      + `Use one of ${JSON.stringify(PROPERTY_TYPES)} -- anything else is silently dropped by `
      + 'the developments type filter and by every segment page.'
    );
  }
  return project;
}

// crm.availableUnits is what every card, filter and segment-page count reads.
// The unit list a visitor actually sees lives in availability.units, and the
// two drifted apart silently: Alisios listed four current references with
// floorplans on its own page while crm.availableUnits was empty, so the
// project counted as zero units everywhere else on the site.
//
// There is no "these are only examples" case. The unit card renderer stamps
// availability.available on every row unconditionally -- 516 units across the
// site say "Available" from a hardcoded string, not from data. So publishing a
// row at all is already a claim that it is available, and the count has to
// match the rows. If a project ever needs to show layouts that are not for
// sale, that badge has to become data-driven first; until then this invariant
// is the only honest one.
// Discovery tags are filter tokens, not prose. The filter lowercases before
// matching, so "Off-Plan" and "Off-plan" are harmless -- but it does not
// stem, so "Sea View" and "Sea Views" are two different tokens. That split
// 18 sea-view projects into 11 and 7: a visitor filtering on sea views saw
// at most eleven of them, and nothing anywhere reported a problem.
//
// Collapse both kinds here so the vocabulary cannot drift apart again.
const TAG_FIELDS = ['practicalTags', 'cardTags', 'lifestyleTags', 'architectureTags',
  'locationTags', 'investmentTags'];

function tagToken(tag) {
  return tag.toLowerCase().replace(/&/g, 'and').replace(/\s+/g, ' ').trim()
    .replace(/s$/, '');
}

// Every tag must exist in content/i18n/tags.json for all nine locales.
//
// The tags are invisible -- they live in data- attributes as search tokens --
// so a missing translation shows no symptom at all. It just means a visitor
// searching in their own language does not find the project. Adding one tag
// to one project.json is enough to reopen the gap, so the check belongs here,
// where the tag enters the build.
const TAG_LOCALES = ['es', 'fr', 'de', 'ru', 'ar', 'nl', 'pl', 'sv', 'no'];
// Place names, prices, dates and bedroom counts are not translated on purpose.
const UNTRANSLATED_TAG = new RegExp(
  '^(Q[1-4] 20|\\d|€|EUR|From €)|Bedroom|Marbella|Estepona|Mijas|Casares|Benahav|Benalm'
  + '|Elviria|Golden Mile|Nueva Andaluc|San Pedro|Guadalmina|Cortijo|Rio Real|Bel Air'
  + '|Fuengirola|Puerto Banús|Golf Valley|Cancelada|Puente Romano|Alcántara|Torremuelle'
  + '|Monteros'
);

// crm.amenities feeds the compare page's catalogue, which renders them
// client-side through i18n.amenityMap. An amenity with no translation is
// silently rendered in English there -- the fallback in liora-compare.js
// capitalises the English string and moves on -- so nothing ever reports it.
// A size label with no entry in SIZE_LABELS prints in English on all nine
// locales, and only on the handful of projects that use a multi-part size --
// so it is invisible unless someone happens to open one of those pages in a
// language they read.
// One area unit and one decimal mark per language.
//
// The corpus had drifted: French wrote "m2" 503 times and "m²" 175, with a
// decimal point where French uses a comma; Swedish and Norwegian mixed "kvm"
// with "m²"; Russian ran 394 decimal points against 203 commas, and eight
// Arabic and Russian values carried a Latin m² instead of م² and м².
//
// None of it broke a page, which is why it survived. It reads as sloppy to
// the one reader who matters -- the one buying in that language.
const AREA_UNIT = {
  es: 'm²', fr: 'm²', de: 'm²', ru: 'м²', ar: 'م²', nl: 'm²', pl: 'm²', sv: 'm²', no: 'm²'
};
const AREA_DECIMAL = {
  es: ',', fr: ',', de: ',', ru: ',', ar: '.', nl: ',', pl: ',', sv: ',', no: ','
};

// Every floor label must be built from parts the composer recognises.
//
// UNIT_FLOORS enumerated whole strings, so each new pairing of a block number
// and a level needed its own row: 139 of 166 values had none, and five locales
// printed the English label on eighteen projects.
//
// The check is recognition, not change. Asking "did the string come out
// different?" fails on labels that are legitimately the same word in the
// target language -- "Penthouse" in French, Dutch and Polish -- and on base
// values that are already Spanish, like "Bloque 4". Asking "is every segment
// a part I know?" has neither problem.
function floorSegmentIsKnown(segment) {
  const trimmed = segment.trim();
  if (!trimmed) return true;
  if (FLOOR_PARTS[trimmed.toLowerCase()]) return true;
  const prefixed = /^([A-Za-zÁ-ú-]+)\s+(.+)$/.exec(trimmed);
  if (prefixed && FLOOR_PREFIXES[prefixed[1].toLowerCase()]) return true;
  if (/^(\d+)(?:st|nd|rd|th)\s+floor$/i.test(trimmed)) return true;
  const tagged = /^(.+?)\s+([A-Z]\d?)$/.exec(trimmed);
  if (tagged && FLOOR_PARTS[tagged[1].toLowerCase()]) return true;
  const suffixed = /^(.+?)\s+\((.+)\)$/.exec(trimmed);
  if (suffixed) return floorSegmentIsKnown(suffixed[1]);
  // No letters worth translating -- an identifier such as "A1" or "No. 7".
  return !/[A-Za-z]{4,}/.test(trimmed);
}

// One English property type, one rendering per language.
//
// hero.type drives the page title, and it is translated in each project's own
// overlay -- so "Apartments & Penthouses" came out four different ways in
// German across the portfolio ("Apartments & Penthäuser", "Apartments und
// Penthouses", "Apartments und Penthäuser", "Wohnungen & Penthäuser") and two
// ways in Russian, Arabic and Norwegian. Each page read fine on its own; only
// the set read wrong, and the set is what a search engine sees.
// Every property type needs its unit.type* string.
//
// localizedUnitBedrooms builds the key name from the type at runtime and
// falls back to the English word when the key is missing -- so penthouse,
// townhouse and duplex units were labelled in English in all nine languages
// and nothing failed. A key built by concatenation needs a check that the
// key exists, because the lookup itself cannot tell you it does not.
function assertUnitTypeStrings() {
  const missing = [];
  for (const type of PROPERTY_TYPES) {
    const key = `unit.type${type[0].toUpperCase()}${type.slice(1)}`;
    const gaps = stringLocaleGaps(key, ['en', ...TAG_LOCALES]);
    if (gaps.length) missing.push(`${key} (${gaps.join(', ')})`);
  }
  if (missing.length) {
    throw new Error(
      `${missing.length} property type(s) have no unit.type string: ${missing.join('; ')}. `
      + 'localizedUnitBedrooms builds this key from PROPERTY_TYPES and silently '
      + 'falls back to English when it is absent.'
    );
  }
}
assertUnitTypeStrings();

// A translation overlay that repeats the English is not a translation.
//
// Nineteen fields carried the full English sentence inside i18n.es, i18n.ru
// and the rest -- an entire project card description among them, English on
// all nine locales. Nothing failed, because the overlay key existed and the
// builder only ever asks whether one is present.
//
// IDENTICAL_BY_DESIGN holds the strings where matching English is the correct
// translation. Keep it small and keep the reason with each entry: a growing
// list here means the check is being silenced rather than answered.
const IDENTICAL_BY_DESIGN = new Set([
  // German writes a construction phase as "Phase" and a quarter as "Q",
  // exactly as English does, and the rest of the label is digits. The
  // site's other phased schemes differ only where a season is spelled out.
  'de|Phase 1: Q3 2027 - Q4 2028 / Phase 2: 2028',
  // "in" is spelled the same in German and Dutch, and both flanking names are
  // proper nouns, so there is nothing left to translate.
  'de|New Golden Mile, <em>in El Campanario</em>',
  'nl|New Golden Mile, <em>in El Campanario</em>',
  // Both halves are the place's own name: the district and the town. Russian
  // and Arabic transliterate them and so differ already; the Latin-script
  // locales write them exactly as Spanish does, and inventing a difference
  // would be worse than the repetition.
  'es|Salto del Agua, <em>San Pedro Alcántara</em>',
  'fr|Salto del Agua, <em>San Pedro Alcántara</em>',
  'de|Salto del Agua, <em>San Pedro Alcántara</em>',
  'nl|Salto del Agua, <em>San Pedro Alcántara</em>',
  'pl|Salto del Agua, <em>San Pedro Alcántara</em>',
  'sv|Salto del Agua, <em>San Pedro Alcántara</em>',
  'no|Salto del Agua, <em>San Pedro Alcántara</em>',
  'es|Salto del Agua, <em>San Pedro</em>',
  'fr|Salto del Agua, <em>San Pedro</em>',
  'de|Salto del Agua, <em>San Pedro</em>',
  'nl|Salto del Agua, <em>San Pedro</em>',
  'pl|Salto del Agua, <em>San Pedro</em>',
  'sv|Salto del Agua, <em>San Pedro</em>',
  'no|Salto del Agua, <em>San Pedro</em>',
  // The project's public name is a Latin-script proper noun, written the same in every language, and
  // it is the whole of these two values (the heading and the page title's lead).
  'es|The Sky <em>Marbella</em>',
  'fr|The Sky <em>Marbella</em>',
  'de|The Sky <em>Marbella</em>',
  'nl|The Sky <em>Marbella</em>',
  'pl|The Sky <em>Marbella</em>',
  'sv|The Sky <em>Marbella</em>',
  'no|The Sky <em>Marbella</em>',
  'ru|The Sky <em>Marbella</em>',
  'ar|The Sky <em>Marbella</em>',
  'es|The Sky Marbella - Benahavís',
  'fr|The Sky Marbella - Benahavís',
  'de|The Sky Marbella - Benahavís',
  'nl|The Sky Marbella - Benahavís',
  'pl|The Sky Marbella - Benahavís',
  'sv|The Sky Marbella - Benahavís',
  'no|The Sky Marbella - Benahavís',
  'ru|The Sky Marbella - Benahavís',
  'ar|The Sky Marbella - Benahavís',
]);

// An overlay that is English with a few accents pasted on is still English.
//
// assertOverlaysAreTranslated only catches an overlay identical to its source.
// Someone had once run a naive "A" -> "À" pass over the French overlays, so a
// dozen of them read "À collection of 72 apartments across seven buildings" --
// one character different from the English, invisible to an equality check,
// and to a French reader worse than plain English: it looks like a broken
// translation rather than a missing one.
//
// Counting English function words was the obvious check and it is too weak;
// "Bedroom opening onto à terrace with mountain views" contains two. What
// separates a translation from a retouched original is how much of the source
// survives word for word. A real translation keeps the proper nouns and the
// numbers and little else.
// Letters only, and only the words the English itself leaves lowercase.
//
// Numbers survive translation by definition, so counting them made "350 000
// EUR - 1 100 000 EUR" look untranslated. Proper nouns survive it too, and
// counting those flagged "Rio Real Golf & Country Club nearby" in all nine
// languages -- correctly translated strings that happen to be mostly a venue
// name. What is left is the ordinary vocabulary, which a translation replaces.
const WORD = /\p{L}+/gu;

function survivingWordRatio(english, overlay) {
  const source = (english.match(WORD) || [])
    .filter((word) => word.length > 2 && word === word.toLowerCase())
    .map((word) => word.toLowerCase());
  if (source.length < 6) return 0;
  const kept = new Set((overlay.toLowerCase().match(WORD) || []));
  return source.filter((word) => kept.has(word)).length / source.length;
}

// The translation guards above only compare strings that exist in both the
// English and the overlay. A locale with no qualitySpecs at all has nothing to
// compare, so it passes, and that language quietly renders the English section.
// The same goes for a translator who drops a category or a line: the overlay
// replaces the list wholesale, and the page loses it with nothing failing.
// So the shape itself is checked: every locale carries the section, with the
// same groups and the same number of lines in each.
function assertQualitySpecs(projects) {
  const problems = [];
  const shape = (spec) => (spec?.groups || []).map((group) => group?.items?.length ?? 0);
  for (const project of projects) {
    const spec = project.qualitySpecs;
    if (!spec) continue;
    const where = project.slug;
    if (!spec.headlineHtml) problems.push(`  ${where}: no headlineHtml`);
    if (!spec.groups?.length) problems.push(`  ${where}: qualitySpecs with no groups`);
    for (const [index, group] of (spec.groups || []).entries()) {
      if (!group?.name?.trim()) problems.push(`  ${where}: group ${index} has no name`);
      if (!group?.items?.length || group.items.some((item) => typeof item !== 'string' || !item.trim())) {
        problems.push(`  ${where}: group "${group?.name}" has an empty or non-text line`);
      }
    }
    const english = shape(spec).join(',');
    for (const locale of TAG_LOCALES) {
      const translated = project.i18n?.[locale]?.qualitySpecs;
      if (!translated) {
        problems.push(`  [${locale}] ${where}: no qualitySpecs, so the page would show the English`);
        continue;
      }
      if (!translated.headlineHtml) problems.push(`  [${locale}] ${where}: no headlineHtml`);
      if (shape(translated).join(',') !== english) {
        problems.push(`  [${locale}] ${where}: lines per group ${shape(translated).join(',')} against English ${english}`);
      }
      if ((translated.groups || []).some((group) => !group?.name?.trim())) {
        problems.push(`  [${locale}] ${where}: a group has no name`);
      }
    }
  }
  if (problems.length) {
    throw new Error(
      `${problems.length} problem(s) in quality specifications:\n${problems.slice(0, 8).join('\n')}\n`
      + 'Every locale must carry the whole specification: a missing or shortened '
      + 'one renders English, or drops lines, without anything else failing.'
    );
  }
  return projects;
}

function assertOverlaysAreNotEnglish(projects) {
  const english = [];
  for (const project of projects) {
    const base = { ...project };
    delete base.i18n;
    for (const locale of TAG_LOCALES) {
      const overlay = project.i18n?.[locale];
      if (!overlay) continue;
      walkPair(base, overlay, null, (source, translated, path) => {
        if (path.endsWith('.src') || path.endsWith('.href') || path.endsWith('.floorplan') || path.includes('.floorplans')) return; // levels are translated at render time
        if (survivingWordRatio(source, translated) < 0.8) return;
        english.push(`  [${locale}] ${project.slug}${path}: "${translated.slice(0, 58)}…"`);
      });
    }
  }
  if (english.length) {
    throw new Error(
      `${english.length} translation overlay value(s) keep four fifths of the English word for word:\n`
      + `${english.slice(0, 6).join('\n')}\n`
      + 'That is an original with accents pasted on, not a translation.'
    );
  }
  return projects;
}

function assertOverlaysAreTranslated(projects) {
  const untranslated = [];
  for (const project of projects) {
    const base = { ...project };
    delete base.i18n;
    for (const locale of TAG_LOCALES) {
      const overlay = project.i18n?.[locale];
      if (!overlay) continue;
      walkPair(base, overlay, (english) => {
        if (english.length <= 40 || english.split(/\s+/).length < 6) return;
        if (IDENTICAL_BY_DESIGN.has(`${locale}|${english}`)) return;
        untranslated.push(`  [${locale}] ${project.slug}: "${english.slice(0, 70)}…"`);
      });
    }
  }
  if (untranslated.length) {
    throw new Error(
      `${untranslated.length} translation overlay value(s) still repeat the English:\n`
      + `${untranslated.slice(0, 5).join('\n')}\n`
      + 'Translate them, or add the string to IDENTICAL_BY_DESIGN with the reason '
      + 'it is correct as it stands.'
    );
  }
  return projects;
}

// Visit every string that appears at the same path in both trees and is equal.
function walkPair(english, overlay, onMatch, onPair, path = '') {
  if (typeof english === 'string' && typeof overlay === 'string') {
    if (onPair && english !== overlay) onPair(english, overlay, path);
    if (onMatch && english === overlay) onMatch(english);
  } else if (english && overlay && !Array.isArray(english) && typeof english === 'object'
             && !Array.isArray(overlay) && typeof overlay === 'object') {
    for (const key of Object.keys(english)) {
      if (key in overlay) walkPair(english[key], overlay[key], onMatch, onPair, `${path}.${key}`);
    }
  } else if (Array.isArray(english) && Array.isArray(overlay)) {
    for (let i = 0; i < Math.min(english.length, overlay.length); i += 1) {
      walkPair(english[i], overlay[i], onMatch, onPair, `${path}[${i}]`);
    }
  }
}

function assertPropertyTypeLabels(projects) {
  const byType = new Map(); // english -> locale -> Map<rendering, slug>
  for (const project of projects) {
    const english = project.hero?.type;
    if (!english) continue;
    if (!byType.has(english)) byType.set(english, new Map());
    const locales = byType.get(english);
    for (const locale of TAG_LOCALES) {
      const rendered = project.i18n?.[locale]?.hero?.type;
      if (!rendered) continue;
      if (!locales.has(locale)) locales.set(locale, new Map());
      locales.get(locale).set(rendered, project.slug);
    }
  }
  const drift = [];
  for (const [english, locales] of byType) {
    for (const [locale, renderings] of locales) {
      if (renderings.size < 2) continue;
      const shown = [...renderings].map(([text, slug]) => `"${text}" (${slug})`).join(' vs ');
      drift.push(`  "${english}" [${locale}]: ${shown}`);
    }
  }
  if (drift.length) {
    throw new Error(
      `${drift.length} property type(s) render more than one way in a language:\n`
      + `${drift.slice(0, 5).join('\n')}\n`
      + 'Pick the form that matches content/i18n/tags.json, so a project\'s type '
      + 'reads the same as the filter chip for it.'
    );
  }
  return projects;
}

function assertFloorLabels(projects) {
  const unknown = new Map();
  for (const project of projects) {
    for (const unit of (project.availability || {}).units || []) {
      const floor = unit.floor;
      if (!floor || UNIT_FLOORS[String(floor).trim()]) continue;
      for (const segment of String(floor).split(/,|\s+&\s+/)) {
        if (!floorSegmentIsKnown(segment)) unknown.set(segment.trim(), project.slug);
      }
    }
  }
  if (unknown.size) {
    const shown = [...unknown].slice(0, 6).map(([seg, slug]) => `  "${seg}" (${slug})`);
    throw new Error(
      `${unknown.size} floor label segment(s) are not in the parts vocabulary:\n`
      + `${shown.join('\n')}\n`
      + 'Add them to FLOOR_PARTS or FLOOR_PREFIXES in '
      + 'scripts/lib/unit_floor_parts.mjs -- an unknown segment prints in English '
      + 'on every locale.'
    );
  }
  return projects;
}

function assertAreaFormatting(projects) {
  const wrong = [];
  const visit = (value, locale, slug) => {
    if (typeof value === 'string') {
      // /assets/ paths carry words like "garden" and digits; they are not copy.
      if (value.includes('assets/liora/')) return;
      const unit = AREA_UNIT[locale];
      const foreign = value.match(/\d\s*(?:m2|kvm|sqm|m²|м²|م²)/g) || [];
      for (const hit of foreign) {
        const symbol = hit.replace(/[\d\s]/g, '');
        if (symbol !== unit) wrong.push(`${slug} [${locale}] uses "${symbol}" where ${locale} uses "${unit}"`);
      }
      const decimals = value.match(new RegExp(`\\d+([.,])\\d{2}\\s*${unit}`, 'g')) || [];
      for (const hit of decimals) {
        const mark = /,\d{2}\s*$/.test(hit.replace(unit, '')) ? ',' : '.';
        if (mark !== AREA_DECIMAL[locale]) {
          wrong.push(`${slug} [${locale}] writes "${hit.trim()}" with "${mark}" where ${locale} uses "${AREA_DECIMAL[locale]}"`);
        }
      }
      return;
    }
    if (Array.isArray(value)) { for (const item of value) visit(item, locale, slug); return; }
    if (value && typeof value === 'object') { for (const item of Object.values(value)) visit(item, locale, slug); }
  };
  for (const project of projects) {
    for (const locale of TAG_LOCALES) visit(project.i18n?.[locale], locale, project.slug);
  }
  if (wrong.length) {
    const shown = [...new Set(wrong)].slice(0, 8);
    throw new Error(
      `${wrong.length} area value(s) use the wrong unit or decimal mark:\n  ${shown.join('\n  ')}`
      + `${wrong.length > shown.length ? `\n  … and ${wrong.length - shown.length} more` : ''}`
    );
  }
  return projects;
}

function assertSizeLabels(projects) {
  const missing = new Map();
  for (const project of projects) {
    const units = (project.availability || {}).units || [];
    for (const [index, unit] of units.entries()) {
      // Most projects translate the whole size string in their own i18n
      // overlay, so the base label never reaches a locale page. Only the units
      // with no overlay fall through to SIZE_LABELS -- flagging the rest would
      // be noise about text nobody ever sees.
      const covered = TAG_LOCALES.every(
        (l) => ((project.i18n?.[l]?.availability?.units || [])[index] || {}).size
      );
      if (covered) continue;
      const raw = String(unit.size || '').trim();
      const segments = raw.split(/,\s+/);
      if (segments.length < 2) continue;
      for (const segment of segments) {
        const match = /^([\d.,]+)\s*(sqm|m²)\s+(.+)$/i.exec(segment.trim());
        if (!match) continue;
        const key = match[3].trim().toLowerCase();
        const entry = SIZE_LABELS[key];
        const gaps = !entry ? ['all nine'] : TAG_LOCALES.filter((l) => !entry[l]);
        if (gaps.length) missing.set(key, `${gaps.join(', ')} (${project.slug})`);
      }
    }
  }
  if (missing.size) {
    throw new Error(
      `${missing.size} unit size label(s) have no translation in SIZE_LABELS:\n`
      + [...missing].map(([k, v]) => `  "${k}" -> missing ${v}`).join('\n')
      + '\nA missing label prints in English on every locale page for that project.'
    );
  }
  return projects;
}

function assertAmenityTranslations(projects) {
  const dictPath = path.join(process.cwd(), 'content', 'i18n', 'amenities.json');
  const dict = JSON.parse(readFileSync(dictPath, 'utf8'));
  const missing = new Map();
  for (const project of projects) {
    for (const amenity of (project.crm || {}).amenities || []) {
      if (typeof amenity !== 'string' || UNTRANSLATED_TAG.test(amenity)) continue;
      const entry = dict[amenity];
      const gaps = !entry ? ['all nine'] : TAG_LOCALES.filter((l) => !entry[l]);
      if (gaps.length) missing.set(amenity, gaps);
    }
  }
  if (missing.size) {
    const lines = [...missing].map(([a, gaps]) => `  "${a}" -> missing ${gaps.join(', ')}`);
    throw new Error(
      `${missing.size} amenity value(s) have no translation in content/i18n/amenities.json:\n`
      + `${lines.join('\n')}\n`
      + 'The compare table falls back to the English string, so this has no visible symptom.'
    );
  }
  return projects;
}

function assertTagTranslations(projects) {
  const dictPath = path.join(process.cwd(), 'content', 'i18n', 'tags.json');
  const dict = JSON.parse(readFileSync(dictPath, 'utf8'));
  const missing = new Map();
  for (const project of projects) {
    for (const field of TAG_FIELDS) {
      for (const tag of (project.discovery || {})[field] || []) {
        if (typeof tag !== 'string' || UNTRANSLATED_TAG.test(tag)) continue;
        const entry = dict[tag];
        const gaps = !entry ? ['all nine'] : TAG_LOCALES.filter((l) => !entry[l]);
        if (gaps.length) missing.set(tag, gaps);
      }
    }
  }
  if (missing.size) {
    const lines = [...missing].map(([tag, gaps]) => `  "${tag}" -> missing ${gaps.join(', ')}`);
    throw new Error(
      `${missing.size} discovery tag(s) have no translation in content/i18n/tags.json:\n`
      + `${lines.join('\n')}\n`
      + 'Tags are invisible search tokens, so an untranslated one has no symptom -- it '
      + 'simply means nobody searching in that language can find the project.'
    );
  }
  return projects;
}

function assertTagVocabulary(projects) {
  const byToken = new Map(); // token -> Map<spelling, slugs[]>
  for (const project of projects) {
    const discovery = project.discovery || {};
    for (const field of TAG_FIELDS) {
      for (const tag of discovery[field] || []) {
        if (typeof tag !== 'string') continue;
        const token = tagToken(tag);
        if (!byToken.has(token)) byToken.set(token, new Map());
        const spellings = byToken.get(token);
        if (!spellings.has(tag)) spellings.set(tag, []);
        spellings.get(tag).push(project.slug);
      }
    }
  }
  for (const [, spellings] of byToken) {
    if (spellings.size < 2) continue;
    const shown = [...spellings]
      .map(([tag, slugs]) => `"${tag}" (${slugs.length} project${slugs.length === 1 ? '' : 's'})`)
      .join(' and ');
    throw new Error(
      `discovery tags: ${shown} are the same tag written two ways. The filter does not `
      + 'stem, so each spelling matches only its own projects and every chip built from '
      + 'one of them silently omits the other. Pick one spelling in content/liora-projects.'
    );
  }
  return projects;
}

function assertAvailability(project) {
  const units = project.availability?.units || [];
  if (!units.length) return project;
  const unknown = units.filter((unit) => unit.status !== undefined && unit.status !== UNIT_STATUS_SOLD);
  if (unknown.length) {
    throw new Error(`${project.slug}: availability.units[].status may only be "${UNIT_STATUS_SOLD}" `
      + `(absent = available); got ${JSON.stringify(unknown[0].status)} on "${unknown[0].reference}".`);
  }
  const open = availableUnitsOf(units);
  const declared = project.crm?.availableUnits;
  if (declared !== open.length) {
    throw new Error(`${project.slug}: crm.availableUnits is ${JSON.stringify(declared)} but `
      + `availability.units publishes ${open.length} available row(s) (${units.length - open.length} `
      + `marked ${UNIT_STATUS_SOLD}), each available one rendered as "Available". `
      + 'They must agree -- the unit list is what the project page shows, crm.availableUnits is '
      + 'what the filters and segment counts read. A sold unit is not counted.');
  }
  // The from-price is the lowest price still on offer. A sold unit's price must
  // not linger as the headline figure after the unit is gone.
  if (open.length < units.length) {
    const prices = open.map(unitPriceValue).filter((n) => n !== null);
    const lowest = prices.length ? Math.min(...prices) : null;
    if (lowest !== null && project.crm?.priceMin !== lowest) {
      throw new Error(`${project.slug}: crm.priceMin is ${JSON.stringify(project.crm?.priceMin)} but the `
        + `lowest unit still available is ${lowest} (${units.length - open.length} unit(s) marked `
        + `${UNIT_STATUS_SOLD}). A sold unit's price cannot be the from-price.`);
    }
  }
  return project;
}

export function loadProjects() {
  // assertTagVocabulary needs the whole set -- a clash is between two projects,
  // not inside one -- so it wraps the list rather than each file.
  return assertQualitySpecs(assertOverlaysAreNotEnglish(assertOverlaysAreTranslated(assertPropertyTypeLabels(assertFloorLabels(assertAreaFormatting(assertSizeLabels(assertAmenityTranslations(assertTagTranslations(assertTagVocabulary(projectFiles()
    .map((file) => assertAvailability(assertPropertyTypes({ ...readJson(file), sourceFile: file })))))))))))))
    .sort((a, b) => {
      const orderA = a.card?.order ?? 999;
      const orderB = b.card?.order ?? 999;
      return orderA === orderB ? a.name.localeCompare(b.name) : orderA - orderB;
    });
}

// Project cards sit one-per-row on phones, two across on tablets and
// three on desktop, so the rendered width never approaches the 1920px
// source.
const CARD_IMAGE_SIZES = '(max-width: 640px) 88vw, (max-width: 1100px) 46vw, 30vw';

// Media-grid tiles sit two-up on phones and four-up on desktop.
const MEDIA_TILE_SIZES = '(max-width: 640px) 46vw, (max-width: 1100px) 30vw, 23vw';

// The discovery filter compares data-status strictly against the three values
// its select offers: off_plan, under_construction, completed. Half the
// portfolio carries a richer free-text status instead -- "Off-plan, building
// licence granted", "Under construction, delivery Q3 2027" -- and every one of
// those cards vanished the moment anyone filtered by status. Fifteen of thirty.
//
// The text is worth keeping: it goes to the CRM payload and says more than a
// slug can. So it stays in the data and is normalised here, at the one point
// where the filter actually reads it.
const COMPARE_STATUSES = ['off_plan', 'under_construction', 'completed'];

function normaliseConstructionStatus(value) {
  if (!value) return value;
  const v = String(value).trim().toLowerCase();
  if (['off_plan', 'under_construction', 'completed'].includes(v)) return v;
  if (v.startsWith('under construction')) return 'under_construction';
  if (v.startsWith('off-plan') || v.startsWith('off plan')) return 'off_plan';
  if (v.includes('key ready') || v.includes('completed') || v.startsWith('resale')) return 'completed';
  return value;
}

function renderProjectCard(project) {
  const meta = project.card?.meta || [
    ['From', project.hero?.startingPrice?.replace(/^From\s+/i, '') || 'On request'],
    ['Type', project.hero?.type || 'Residences'],
    ['Delivery', project.hero?.delivery || 'On request']
  ];
  const discovery = project.discovery || {};
  const price = discovery.price || project.schema?.price || priceNumber(project.hero?.startingPrice);
  const completion = discovery.completionSort || completionRank(project.hero?.delivery);
  const lifestyleTags = normaliseCardList(discovery.lifestyleTags);
  const architectureTags = normaliseCardList(discovery.architectureTags);
  const locationTags = normaliseCardList(discovery.locationTags);
  const investmentTags = [
    ...normaliseCardList(discovery.investmentTags),
    ...normaliseCardList(discovery.buyerIntentTags)
  ];
  const practicalTags = normaliseCardList(discovery.practicalTags || [
    ...(discovery.propertyTypes || []),
    discovery.bedrooms,
    discovery.status,
    discovery.availability
  ]);
  const allTags = [
    ...lifestyleTags,
    ...architectureTags,
    ...locationTags,
    ...investmentTags,
    ...practicalTags
  ];
  const cardTags = discovery.cardTags || allTags.slice(0, 4);
  const crm = project.crm || {};
  const propertyTypes = normaliseCardList(crm.propertyTypes);

  const card = project.card || {};
  const badge = card.badge || titleCase(discovery.status || 'Current Release');
  const priceValue = (meta.find(([label]) => /^from$/i.test(label)) || [])[1]
    || project.hero?.startingPrice?.replace(/^From\s+/i, '')
    || 'On request';
  const dataAttrs = `${attr('data-title', project.name)}${attr('data-price', price)}${attr('data-completion', completion)}${attr('data-release', discovery.releaseDate)}${attr('data-priority', discovery.priority ?? project.card?.order ?? 999)}${attr('data-featured', discovery.featured ? 'true' : 'false')}${attr('data-area', discovery.area)}${discoveryAttr('data-property-types', propertyTypes)}${attr('data-status', normaliseConstructionStatus(crm.constructionStatus))}${attr('data-bedrooms-min', crm.bedroomsMin)}${attr('data-bedrooms-max', crm.bedroomsMax)}${attr('data-sizes', projectSizes(project).join(' ') || null)}${discoveryAttr('data-tags', allTags)}${discoveryAttr('data-lifestyle', lifestyleTags)}${discoveryAttr('data-architecture', architectureTags)}${discoveryAttr('data-location', locationTags)}${discoveryAttr('data-investment', investmentTags)}${discoveryAttr('data-practical', practicalTags)}${cardCoordinateAttrs(project)}`;

  return '          ' + renderUnifiedCard({
    project,
    gallery: renderProjectCardGallery(project, { fallback: responsiveCardImageTag(cardImage(project)) }),
    href: project.output,
    name: project.name,
    badge,
    price: priceValue,
    location: card.label || card.locExtended || project.hero?.location || 'New Development',
    description: card.description || project.description,
    type: project.hero?.type || '',
    t: enT,
    id: project.slug,
    attrs: ' data-project-card' + dataAttrs,
    indent: '          '
  });
}

function titleCase(value = '') {
  return String(value).replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

function renderHomeCard(project, index) {
  const card = project.card || {};
  const discovery = project.discovery || {};
  const meta = card.meta || [
    ['From', project.hero?.startingPrice?.replace(/^From\s+/i, '') || 'On request'],
    ['Type', project.hero?.type || 'Residences'],
    ['Delivery', project.hero?.delivery || 'On request']
  ];
  const priceValue = (meta.find(([label]) => /^from$/i.test(label)) || [])[1]
    || project.hero?.startingPrice?.replace(/^From\s+/i, '')
    || 'On request';
  const badge = card.badge || titleCase(discovery.status || 'Current Release');
  const loc = card.label || card.locExtended || project.hero?.location || '';
  const picture = renderProjectCardGallery(project, { fallback: responsiveCardImageTag(cardImage(project)) });

  return '      ' + renderUnifiedCard({
    project,
    gallery: picture,
    href: project.output,
    name: project.name,
    badge,
    price: priceValue,
    location: loc,
    description: card.description || project.description,
    type: project.hero?.type || '',
    t: enT,
    className: 'reveal',
    style: `transition-delay:${(0.2 + index * 0.05).toFixed(2)}s`,
    indent: '      '
  });
}






const HOME_CARD_LIMIT = 6;

function updateHomepageProjectCards(projects) {
  if (!existsSync(homepagePage)) return false;

  const html = readFileSync(homepagePage, 'utf8');
  const start = html.indexOf(generatedHomeCardsStart);
  const end = html.indexOf(generatedHomeCardsEnd);

  if (start === -1 || end === -1 || end < start) {
    throw new Error('nueva-living-home.html is missing NUEVA GENERATED HOME PROJECTS markers.');
  }

  const featured = projects
    .filter((project) => project.discovery?.featured && !project.archived)
    .sort((a, b) => (a.discovery?.priority ?? a.card?.order ?? 999) - (b.discovery?.priority ?? b.card?.order ?? 999))
    // Six is what a visitor will compare on one page; the catalogue holds the rest.
    .slice(0, HOME_CARD_LIMIT);

  const cards = featured.map(renderHomeCard).join('\n\n');
  const before = html.slice(0, start + generatedHomeCardsStart.length);
  const after = html.slice(end);
  const next = `${before}\n${cards}\n      ${after}`;
  writeFileSync(homepagePage, next);
  return true;
}

function writeGeneratedGrid(html, { gridMarkerAttr, startMarker, endMarker, cards, label }) {
  const attrIndex = html.indexOf(gridMarkerAttr);
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker);

  if (attrIndex === -1) {
    throw new Error(`developments.html is missing the ${label} grid container.`);
  }
  if (start === -1 || end === -1 || end < start) {
    throw new Error(`developments.html is missing ${label} markers.`);
  }

  const tagClose = html.indexOf('>', attrIndex);
  const gridStart = html.lastIndexOf('<div', attrIndex);
  const gridContentStart = tagClose + 1;
  const lineStart = html.lastIndexOf('\n', gridStart) + 1;
  const gridIndent = html.slice(lineStart, gridStart);
  const cardIndent = `${gridIndent}  `;
  const generatedBlock = `\n${cardIndent}${startMarker}\n${cards}\n${cardIndent}${endMarker}`;
  return `${html.slice(0, gridContentStart)}${generatedBlock}${html.slice(end + endMarker.length)}`;
}

function updateDevelopmentsPage(projects) {
  if (!existsSync(developmentsPage)) return false;

  const activeProjects = projects.filter((project) => !project.archived);
  // "Earlier Sold Projects" is a track-record tab: developments that have
  // sold out and are no longer part of the active marketing set. Set
  // `"archived": true` on a project's project.json to move it here.
  const soldProjects = projects.filter((project) => project.archived);

  let html = readFileSync(developmentsPage, 'utf8');
  html = writeGeneratedGrid(html, {
    gridMarkerAttr: 'data-project-grid',
    startMarker: generatedProjectsStart,
    endMarker: generatedProjectsEnd,
    cards: activeProjects.map(renderProjectCard).join('\n'),
    label: 'NUEVA GENERATED PROJECTS'
  });

  if (html.includes('data-archived-project-grid')) {
    html = writeGeneratedGrid(html, {
      gridMarkerAttr: 'data-archived-project-grid',
      startMarker: generatedArchivedProjectsStart,
      endMarker: generatedArchivedProjectsEnd,
      cards: soldProjects.map(renderProjectCard).join('\n'),
      label: 'NUEVA GENERATED ARCHIVED PROJECTS'
    });
  }

  html = withProjectItemList(html, activeProjects);

  // The result count ships in the markup and the filter script rewrites it once it runs. It used to
  // ship as a hand-typed "5", so every load painted 5 and then jumped to 99; it is the real number now.
  html = html.replace(/(data-result-count-summary[^>]*>)\d+( curated developments<)/g, `$1${activeProjects.length}$2`);

  writeFileSync(developmentsPage, html);
  return true;
}

// The page's CollectionPage JSON-LD names the catalogue it shows, so an assistant or
// a search engine reading the structured data gets every development with its link,
// not only the cards that happen to be in the rendered HTML.
function withProjectItemList(html, projects) {
  const pattern = /<script type="application\/ld\+json">\s*(\{[^<]*?"@type": "CollectionPage"[^<]*?\})\s*<\/script>/;
  const match = pattern.exec(html);
  if (!match) return html;
  const data = JSON.parse(match[1]);
  data.mainEntity = {
    '@type': 'ItemList',
    numberOfItems: projects.length,
    itemListElement: projects.map((project, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: `${siteUrl}/${project.output}`,
      name: project.name
    }))
  };
  const block = `<script type="application/ld+json">\n${JSON.stringify(data, null, 2)}\n  </script>`;
  return html.slice(0, match.index) + block + html.slice(match.index + match[0].length);
}

async function syncProjectsToCrm(projects) {
  const secret = cleanEnvironmentValue(process.env.CRM_WEBHOOK_SECRET);
  if (!secret) {
    return {
      enabled: false,
      reason: 'CRM_WEBHOOK_SECRET is not available in the build environment'
    };
  }

  const webhookUrl = cleanEnvironmentValue(process.env.CRM_PROPERTY_WEBHOOK_URL)
    || DEFAULT_PROPERTY_WEBHOOK_URL;
  const strict = cleanEnvironmentValue(process.env.CRM_PROPERTY_SYNC_STRICT).toLowerCase() === 'true';
  const results = [];

  for (const project of projects) {
    const payload = projectToPropertyPayload(project, { siteUrl });
    const errors = validatePropertyPayload(payload, payload);

    if (errors.length) {
      const message = `${project.name || project.slug}: ${errors.join('; ')}`;
      results.push({ name: project.name || project.slug, success: false, error: message });
      if (strict) throw new Error(`CRM property sync validation failed: ${message}`);
      console.warn(`CRM property sync skipped: ${message}`);
      continue;
    }

    try {
      const result = await sendPropertyToCrm(payload, { secret, webhookUrl });
      results.push({
        name: payload.name,
        success: true,
        property_id: result.property_id,
        action: result.action
      });
    } catch (error) {
      const message = error.message || 'Unknown CRM property sync error';
      results.push({ name: payload.name, success: false, error: message });
      if (strict) throw error;
      console.warn(`CRM property sync failed for ${payload.name}: ${message}`);
    }
  }

  return {
    enabled: true,
    synced: results.filter((item) => item.success).length,
    failed: results.filter((item) => !item.success).length,
    results
  };
}

// Required sections whose headlineHtml (and, for a couple, copy) is
// interpolated directly into the page with no fallback -- an omitted
// field would otherwise render as the literal string "undefined" on a
// live page instead of failing the build. `media` is only required
// when the project actually has media.items.
const REQUIRED_SECTIONS = [
  'overview', 'residences', 'availability', 'location', 'why',
  'architecture', 'privateViewing', 'lifestyle', 'timeline', 'enquiry'
];

function validateProject(project) {
  const label = path.relative(process.cwd(), project.sourceFile);
  // "EUR2,400,000" reads as one fused word; the house style is "EUR
  // 2,400,000" with a space. Catches the mistake at build time instead of
  // relying on every future project remembering the rule by hand.
  const euroNoSpace = JSON.stringify(project).match(/EUR(?=[0-9])/);
  if (euroNoSpace) {
    throw new Error(`${label}: found "EUR" fused directly to a digit (no space) -- house style is "EUR 1,234,567". Search the file for "EUR" followed by a number and add the space.`);
  }
  for (const key of REQUIRED_SECTIONS) {
    const section = project[key];
    if (!section || typeof section.headlineHtml !== 'string' || !section.headlineHtml.trim()) {
      throw new Error(`${label}: "${key}.headlineHtml" is missing -- it renders directly into the page with no fallback.`);
    }
  }
  // investment.cards and trustDossier.cards feed the merged "Why This
  // Project" grid alongside why.points -- their own headlineHtml/copy no
  // longer render anywhere, but the cards themselves still need to exist.
  if (!project.investment?.cards?.length) {
    throw new Error(`${label}: "investment.cards" is missing or empty -- it feeds the merged Why This Project grid.`);
  }
  if (!project.trustDossier?.cards?.length) {
    throw new Error(`${label}: "trustDossier.cards" is missing or empty -- it feeds the merged Why This Project grid.`);
  }
  // The residence card reads item.name / item.meta / item.features. An array
  // of [label, body] pairs passes every other check and renders as a grid of
  // completely empty cards with only the floorplans button in them.
  for (const item of project.residences?.items || []) {
    if (Array.isArray(item) || typeof item !== 'object' || item === null || !String(item.name || '').trim()) {
      throw new Error(`${label}: every "residences.items" entry must be an object with a non-empty "name" (plus optional "meta" and "features") -- otherwise the residence cards render empty.`);
    }
  }
  // When a residence card is named after a specific released unit ("Villa 01")
  // rather than a type ("Independent Villa"), the availability table is the
  // single source of truth for that unit's price and areas. Nothing else stops
  // the two from drifting apart, or from being swapped between two cards --
  // which reads as a real price on the wrong house.
  const unitsByRef = new Map((project.availability?.units || [])
    .filter((unit) => unit?.reference)
    .map((unit) => [String(unit.reference).trim(), unit]));
  for (const item of project.residences?.items || []) {
    const unit = unitsByRef.get(String(item.name).trim());
    if (!unit) continue;
    const values = (item.meta || []).map(([, value]) => String(value));
    if (unit.price && !values.includes(String(unit.price))) {
      throw new Error(`${label}: residence card "${item.name}" does not carry that unit's availability price ("${unit.price}") -- its "meta" reads ${JSON.stringify(values)}. A residence card named after a unit must agree with the availability table.`);
    }
    for (const area of values.filter((value) => /m²/.test(value))) {
      if (unit.size && !String(unit.size).includes(area.replace(/\s*m²$/, ''))) {
        throw new Error(`${label}: residence card "${item.name}" states an area ("${area}") that does not appear in that unit's availability size ("${unit.size}").`);
      }
    }
  }
  // Locale overlays replace the whole items array, so a translation could
  // reorder the cards and silently attach one villa's figures to the other.
  // Residence *type* names are translated ("Apartment" -> "Apartamento"), so
  // only cards named after a unit reference can be compared by name -- those
  // are identifiers and must read identically in every locale.
  const englishNames = (project.residences?.items || []).map((item) => String(item.name));
  const englishRefs = englishNames.map((name) => (unitsByRef.has(name.trim()) ? name : null));
  for (const [locale, overlay] of Object.entries(project.i18n || {})) {
    const names = (overlay?.residences?.items || []).map((item) => String(item?.name));
    if (!names.length) continue;
    if (names.length !== englishNames.length) {
      throw new Error(`${label}: "i18n.${locale}.residences.items" has ${names.length} cards but English has ${englishNames.length} -- the arrays are positional, so a different length shifts figures onto the wrong residence.`);
    }
    englishRefs.forEach((ref, index) => {
      if (ref && names[index] !== ref) {
        throw new Error(`${label}: "i18n.${locale}.residences.items[${index}].name" is "${names[index]}" but English has the unit reference "${ref}" -- unit references must not be translated or reordered, or the translated figures land on the wrong residence.`);
      }
    });
  }
  // The layout cards are positional in exactly the way the residence cards
  // are: the translated array supplies the name and the meta rows, the English
  // one supplies the frames and the poster. A short or reordered overlay would
  // hand one layout's plan to another layout's description.
  const englishLayouts = project.layouts?.types || [];
  if (englishLayouts.length) {
    for (const [locale, overlay] of Object.entries(project.i18n || {})) {
      const translated = overlay?.layouts?.types;
      if (!translated) continue;
      if (translated.length !== englishLayouts.length) {
        throw new Error(`${label}: "i18n.${locale}.layouts.types" has ${translated.length} layouts but English has ${englishLayouts.length} -- the arrays are positional, so a different length puts one layout's plan under another layout's name.`);
      }
    }
  }
  // Adding location.site is the whole per-project input for the live map, so a
  // coordinate that has never been routed must not silently fall back to the
  // old SVG map -- the author would reasonably assume the new map was live.
  if (Array.isArray(project.location?.site) && !hasLiveLocationMap(project.slug)) {
    throw new Error(`${label}: "location.site" is set but ${project.slug} has no routed map data. Run: node scripts/build_location_maps.mjs --project=${project.slug}`);
  }
  // A tour URL is embedded in an iframe, so it is the one field on a project
  // that can execute third-party code on the page. Hosts are allowlisted one
  // at a time -- not a shortener, not a redirect, not http.
  //
  // aeroscantour.com hosts the Korall 360 tour and was added on the owner's
  // explicit instruction. Note that its page loads YouTube and Vimeo players
  // of its own, so allowing the host allows those too; that is the trade for
  // keeping the visitor on the page rather than sending them off-site.
  const TOUR_HOSTS = [
    { match: /(^|\.)matterport\.com$/, path: '/show', requireParam: 'm' },
    { match: /(^|\.)aeroscantour\.com$/, path: '/' },
    // Kuula, under the developer's own subdomain, carries the La Resina
    // aerial tour. Added on the owner's instruction with the same trade as
    // the host above: the tour's panoramas have the developer's name burnt
    // into them, which no embed can strip.
    { match: /(^|\.)viewin360\.co$/, path: '/share' }
  ];
  const tourUrl = project.media?.tour?.url;
  if (tourUrl !== undefined) {
    let parsed = null;
    try { parsed = new URL(String(tourUrl)); } catch { parsed = null; }
    const host = parsed && parsed.protocol === 'https:'
      && TOUR_HOSTS.find((entry) => entry.match.test(parsed.hostname));
    const ok = host
      && parsed.pathname.startsWith(host.path)
      && (!host.requireParam || parsed.searchParams.get(host.requireParam));
    if (!ok) {
      throw new Error(`${label}: "media.tour.url" must be an https link on an allowlisted tour host (got ${JSON.stringify(tourUrl)}).`);
    }
  }
  // location.mapArea is a MAP_LANDMARKS key, not prose. resolveMapArea() falls
  // back to marbellaCentre for anything it does not recognise, so a descriptive
  // string ("Cortijo Blanco, San Pedro de Alcantara, Marbella") silently plants
  // the marker in the wrong town rather than failing.
  const mapArea = project.location?.mapArea;
  if (mapArea !== undefined && !Object.prototype.hasOwnProperty.call(MAP_LANDMARKS, mapArea)) {
    throw new Error(`${label}: "location.mapArea" is "${mapArea}", which is not a MAP_LANDMARKS key -- the marker would fall back to marbellaCentre. Use one of: ${Object.keys(MAP_LANDMARKS).join(', ')}.`);
  }
  if (project.media?.items?.length) {
    if (typeof project.media.headlineHtml !== 'string' || !project.media.headlineHtml.trim()) {
      throw new Error(`${label}: "media.headlineHtml" is missing -- required whenever media.items is set.`);
    }
    if (typeof project.media.copy !== 'string' || !project.media.copy.trim()) {
      throw new Error(`${label}: "media.copy" is missing -- required whenever media.items is set.`);
    }
    if (!project.media.items.some((item) => item.category)) {
      throw new Error(`${label}: no media.items have a "category" -- the preview grid groups by category, so without one it renders as an empty gap above the "View all" button.`);
    }
    // Category labels are translated through the strings dictionary, and t()
    // falls back to the key, so a new category with no entry silently renders
    // the literal "mediaCategory.Foo" as the tile label in every locale.
    const undeclared = [...new Set(project.media.items.map((item) => item.category).filter(Boolean))]
      .filter((category) => !hasString(`mediaCategory.${category}`));
    if (undeclared.length) {
      throw new Error(`${label}: media category ${undeclared.map((c) => `"${c}"`).join(', ')} has no "mediaCategory.<name>" entry in content/i18n/strings.json -- the gallery tile would show the raw key as its label.`);
    }
  }
}

const written = [];
const projects = loadProjects();
for (const project of projects) {
  if (!project.slug || !project.output) {
    throw new Error(`${path.relative(process.cwd(), project.sourceFile)} must include slug and output.`);
  }
  validateProject(project);

  for (const { code: locale } of LOCALES) {
    const outputPath = localizedPath(project.output, locale);
    const html = renderProject(project, locale);
    const fullPath = path.resolve(outputPath);
    mkdirSync(path.dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, qualifyFragmentLinks(html, outputPath, locale));
    written.push(outputPath);
  }
}

const developmentsUpdated = updateDevelopmentsPage(projects);
const homepageUpdated = updateHomepageProjectCards(projects);
const crmSync = await syncProjectsToCrm(projects);

const searchCatalogDir = path.resolve('netlify/functions/data');
mkdirSync(searchCatalogDir, { recursive: true });
writeFileSync(path.join(searchCatalogDir, 'projects-catalog.json'), JSON.stringify(buildSearchCatalog(projects), null, 2));
// The assistant connector's catalogue: public page fields only, in all ten languages.
// English copy writes some amounts as "EUR 740,000" and others as "€740,000"; the connector shows them
// side by side on one card, so its English entries use the euro sign throughout. The other nine
// languages already spell amounts their own way.
const euroSign = (value) => (typeof value === 'string' ? value.replace(/\bEUR\s?(?=\d)/g, '€')
  : Array.isArray(value) ? value.map(euroSign)
    : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, euroSign(v)])) : value);
const mcpCatalog = buildMcpCatalog(projects);
for (const project of mcpCatalog.projects) if (project.locales?.en) project.locales.en = euroSign(project.locales.en);
writeFileSync(path.join(searchCatalogDir, 'mcp-catalog.json'), JSON.stringify(mcpCatalog));

const compareCatalogDir = path.resolve('assets/liora/data');
mkdirSync(compareCatalogDir, { recursive: true });
writeFileSync(path.join(compareCatalogDir, 'projects-catalog.json'), JSON.stringify(buildCompareCatalog(projects), null, 2));

console.log(JSON.stringify({ written, developmentsUpdated, homepageUpdated, crmSync }, null, 2));

// The short fact block that opens every project page, ahead of the marketing copy: where it is,
// what the homes cost, how many bedrooms, when it is finished and how far the build has got.
//
// It exists for the reader who wants five facts before anything else, and for the assistants that
// quote a page: asked "what does X cost and when is it ready", a model takes the first plain
// statement it finds, and on the signature pages that used to be a paragraph of mood. Every value is
// read from the record and every format from what the locale already prints elsewhere -- the price
// through the same formatter as the homes table, the delivery line from the overlay's own
// hero.delivery (so the quarter is "K4 2027" in Swedish because the overlay says so), the tax word
// from the strings the v2 template already uses. Nothing here is typed per page.
//
// A row with no data is left out rather than filled with a dash.
import { priceFormatter, completionText, v2t } from './property_v2.mjs';
import { PRICE_FORMAT } from './prices.mjs';

export const FACT_BRIEF_STRINGS = {
  title: { en: '{name} at a glance', es: '{name} en resumen', fr: '{name} en bref', de: '{name} auf einen Blick', ru: '{name}: главное', ar: '{name} في لمحة', nl: '{name} in het kort', pl: '{name} w skrócie', sv: '{name} i korthet', no: '{name} i korte trekk' },
  location: { en: 'Location', es: 'Ubicación', fr: 'Emplacement', de: 'Lage', ru: 'Расположение', ar: 'الموقع', nl: 'Ligging', pl: 'Lokalizacja', sv: 'Läge', no: 'Beliggenhet' },
  prices: { en: 'Prices', es: 'Precios', fr: 'Prix', de: 'Preise', ru: 'Цены', ar: 'الأسعار', nl: 'Prijzen', pl: 'Ceny', sv: 'Priser', no: 'Priser' },
  bedrooms: { en: 'Bedrooms', es: 'Dormitorios', fr: 'Chambres', de: 'Schlafzimmer', ru: 'Спальни', ar: 'غرف النوم', nl: 'Slaapkamers', pl: 'Sypialnie', sv: 'Sovrum', no: 'Soverom' },
  delivery: { en: 'Completion', es: 'Entrega', fr: 'Livraison', de: 'Fertigstellung', ru: 'Сдача', ar: 'التسليم', nl: 'Oplevering', pl: 'Oddanie', sv: 'Inflyttning', no: 'Ferdigstillelse' },
  stage: { en: 'Build stage', es: 'Estado de la obra', fr: 'Avancement', de: 'Projektstand', ru: 'Статус объекта', ar: 'مرحلة المشروع', nl: 'Projectfase', pl: 'Etap inwestycji', sv: 'Projektstatus', no: 'Prosjektstatus' },
  range: { en: '{min} to {max}', es: 'De {min} a {max}', fr: 'De {min} à {max}', de: '{min} bis {max}', ru: 'От {min} до {max}', ar: 'من {min} إلى {max}', nl: '{min} tot {max}', pl: 'Od {min} do {max}', sv: '{min} till {max}', no: '{min} til {max}' },
  off_plan: { en: 'Off-plan', es: 'Sobre plano', fr: 'Vente sur plan', de: 'Verkauf vom Plan', ru: 'На стадии проекта', ar: 'البيع على المخطط', nl: 'Verkoop op plan', pl: 'Sprzedaż z planu', sv: 'Säljs på ritning', no: 'Selges på tegning' },
  under_construction: { en: 'Under construction', es: 'En construcción', fr: 'En construction', de: 'Im Bau', ru: 'Строится', ar: 'قيد الإنشاء', nl: 'In aanbouw', pl: 'W budowie', sv: 'Under uppförande', no: 'Under bygging' },
  completed: { en: 'Completed', es: 'Obra terminada', fr: 'Travaux achevés', de: 'Fertiggestellt', ru: 'Строительство завершено', ar: 'مكتمل البناء', nl: 'Opgeleverd', pl: 'Budowa zakończona', sv: 'Färdigbyggt', no: 'Ferdigbygget' }
};

export function assertFactBriefStrings(locales) {
  const missing = [];
  for (const [key, entry] of Object.entries(FACT_BRIEF_STRINGS)) {
    for (const locale of locales) if (!entry[locale]) missing.push(`${key} [${locale}]`);
  }
  if (missing.length) throw new Error(`fact_brief: ${missing.length} missing translation(s): ${missing.slice(0, 6).join(', ')}`);
}

const fb = (key, locale, vars = {}) => Object.entries(vars)
  .reduce((acc, [name, val]) => acc.replaceAll(`{${name}}`, String(val)), FACT_BRIEF_STRINGS[key][locale] ?? FACT_BRIEF_STRINGS[key].en);

// The three stages the developments filter already sorts by, read from the English record the
// same way (build_property_pages normaliseConstructionStatus). Anything else is left out.
export function buildStage(constructionStatus) {
  const v = String(constructionStatus || '').trim().toLowerCase();
  if (['off_plan', 'under_construction', 'completed'].includes(v)) return v;
  if (v.startsWith('under construction')) return 'under_construction';
  if (v.startsWith('off-plan') || v.startsWith('off plan')) return 'off_plan';
  if (v.includes('key ready') || v.includes('completed') || v.startsWith('resale')) return 'completed';
  return null;
}

const toNumber = (value) => {
  const n = typeof value === 'string' ? Number(value.trim()) : value;
  return Number.isFinite(n) ? n : undefined;
};

// The tax wording beside the price. The v2 template states "plus VAT" beside every price it shows,
// so its block says the same; a signature page says it only where the record does. A project sold
// with transfer tax instead ("+ 7% ITP") says that, in the overlay's own spelling.
function taxWording({ project, sourceProject, locale, isV2 }) {
  const en = String(sourceProject.hero?.startingPrice || '');
  if (/\bITP\b/.test(en)) {
    const tail = String(project.hero?.startingPrice || en).split('+').slice(1).join('+').trim();
    return tail ? { joiner: ' + ', text: tail } : null;
  }
  const unitsSayVat = (sourceProject.availability?.units || []).some((unit) => /\+\s*VAT\b/i.test(String(unit.price || '')));
  if (isV2 || /\bVAT\b/i.test(en) || unitsSayVat) {
    const word = v2t('v2.plusVat', locale, {}, () => '');
    // "Exkl. IVA" heads a column in the strip; inside a line it continues the sentence.
    return { joiner: locale === 'ar' ? '، ' : ', ', text: locale === 'de' || locale === 'ar' ? word.replace(/^Zzgl\./, 'zzgl.') : word.charAt(0).toLowerCase() + word.slice(1) };
  }
  return null;
}

/**
 * @returns {{ rows: [string, string][], title: string }} the facts in the page's language
 */
export function factBriefRows({ project, sourceProject, locale, isV2 }) {
  const s = (key, vars) => v2t(key, locale, vars, () => key);
  const { fmt } = priceFormatter(locale, PRICE_FORMAT);
  // A price never breaks across lines ("600 000 €" read as "600" and "000 €" in a narrow column).
  const eur = (n) => fmt(n).replace(/ /g, '\u00a0');
  const crm = sourceProject.crm || {};
  const rows = [];

  const location = String(project.hero?.location || sourceProject.hero?.location || '').trim();
  if (location) rows.push([fb('location', locale), location]);

  const low = toNumber(crm.priceMin ?? sourceProject.discovery?.price ?? sourceProject.schema?.price);
  const high = toNumber(crm.priceMax);
  if (low && (crm.currency || sourceProject.schema?.priceCurrency || 'EUR') === 'EUR') {
    const range = high && high > low ? fb('range', locale, { min: eur(low), max: eur(high) }) : s('v2.priceFrom', { price: eur(low) });
    const tax = taxWording({ project, sourceProject, locale, isV2 });
    rows.push([fb('prices', locale), tax ? `${range}${tax.joiner}${tax.text}` : range]);
  }

  const bedMin = toNumber(crm.bedroomsMin);
  const bedMax = toNumber(crm.bedroomsMax);
  if (bedMin !== undefined || bedMax !== undefined) {
    const lo = bedMin ?? bedMax;
    const hi = bedMax ?? bedMin;
    const word = (n) => (n === 0 ? s('v2.studio') : String(n));
    rows.push([fb('bedrooms', locale), lo === hi ? word(lo) : fb('range', locale, { min: word(lo), max: word(hi) })]);
  }

  const statusEn = String(crm.constructionStatus || '').toLowerCase();
  const done = /^(completed|key ready|key-ready)|^key ready|ready to move in/.test(statusEn) && !/^(off-plan|under construction)/.test(statusEn);
  const delivery = done ? s('v2.keyReady') : completionText(project, sourceProject, s);
  if (delivery) rows.push([fb('delivery', locale), delivery]);

  const stage = buildStage(crm.constructionStatus);
  if (stage) rows.push([fb('stage', locale), fb(stage, locale)]);

  return { title: fb('title', locale, { name: project.shortName || project.name }), rows };
}

export function renderFactBrief({ project, sourceProject, locale, isV2, esc }) {
  const { title, rows } = factBriefRows({ project, sourceProject, locale, isV2 });
  if (rows.length < 3) return '';
  const id = 'fact-brief-title';
  return `<section class="fact-brief${isV2 ? ' sec' : ''}" id="at-a-glance" aria-labelledby="${id}" data-fact-brief>
    <div class="fact-brief-in">
      <h2 class="fact-brief-title" id="${id}">${esc(title)}</h2>
      <dl class="fact-brief-list">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    </div>
  </section>`;
}


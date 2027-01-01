// Translations for the chrome on the listing card (lib/project_card.mjs).
//
// The homepage, developments and segment grids are rendered once in English
// and turned into the other five languages by find/replace entry tables.
// The area pages render per locale with t() directly and do not need these,
// but they are harmless there.
//
// Two kinds of entry live here:
//
//   Static   fixed wording -- the column labels, "From", the CTA, the status
//            badges. Written out once.
//
//   Derived  wording that contains numbers: "14 of 88 left", "2-4 bed", and
//            the delivery strings, which differ per project. These cannot be
//            hand-written because the numbers vary, so they are generated
//            from the project files and the same i18n strings the area pages
//            use. A new project needs no entry here.
//
// Every entry is keyed on the class name that immediately precedes the text
// so it can never match the same words elsewhere in the page.

import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { t } from './i18n.mjs';

const LOCALES = ['es', 'fr', 'de', 'ru', 'ar', 'nl', 'pl', 'sv', 'no'];
const PROJECT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'content', 'liora-projects');

// CRM numbers arrive as numbers on thirteen projects and as strings on one
// ("4", "15"). Number.isFinite rejects a string, so that project silently
// lost its Homes and Available columns and its unit badge -- no error, just
// a card with one fact instead of three. Coerce rather than trust the type.
function toNumber(value) {
  const n = typeof value === 'string' ? Number(value.trim()) : value;
  return Number.isFinite(n) ? n : undefined;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Build one entry from an i18n key: English is the `find`, each locale the
// replacement, both wrapped in the class prefix that anchors the match.
function entryFromKey(prefix, key, vars = {}) {
  const entry = { find: `${prefix}${escapeHtml(t(key, 'en', vars))}<` };
  for (const locale of LOCALES) {
    entry[locale] = `${prefix}${escapeHtml(t(key, locale, vars))}<`;
  }
  return entry;
}

export const CARD_CHROME_ENTRIES = [
  // Status badge over the image
  { find: 'dev-badge">Completed, Ready To Move In', es: 'dev-badge">Finalizado, listo para entrar', fr: 'dev-badge">Terminé, prêt à emménager', de: 'dev-badge">Fertiggestellt, bezugsfertig', ru: 'dev-badge">Завершено, готово к заселению', ar: 'dev-badge">مكتمل، جاهز للسكن', nl: 'dev-badge">Voltooid, klaar om te betrekken', pl: 'dev-badge">Ukończone, gotowe do zamieszkania', sv: 'dev-badge">Färdigställd, inflyttningsklar', no: 'dev-badge">Ferdigstilt, klar for innflytting' },
  { find: 'dev-badge">Current Release', es: 'dev-badge">Fase actual', fr: 'dev-badge">Phase actuelle', de: 'dev-badge">Aktuelle Phase', ru: 'dev-badge">Текущая очередь', ar: 'dev-badge">المرحلة الحالية', nl: 'dev-badge">Huidige fase', pl: 'dev-badge">Bieżąca pula', sv: 'dev-badge">Aktuell fas', no: 'dev-badge">Gjeldende fase' },
  // Same label, different wrapper. The dev-badge entry above only ever
  // matched the card badge; the fact row underneath it renders through
  // dev-fact-sub and stayed English on 145 locale placements.
  { find: 'dev-fact-sub">Current Release', es: 'dev-fact-sub">Fase actual', fr: 'dev-fact-sub">Phase actuelle', de: 'dev-fact-sub">Aktuelle Phase', ru: 'dev-fact-sub">Текущая очередь', ar: 'dev-fact-sub">المرحلة الحالية', nl: 'dev-fact-sub">Huidige fase', pl: 'dev-fact-sub">Bieżąca pula', sv: 'dev-fact-sub">Aktuell fas', no: 'dev-fact-sub">Gjeldende fase' },
  { find: 'dev-fact-sub">Final Release', es: 'dev-fact-sub">Última fase', fr: 'dev-fact-sub">Dernière phase', de: 'dev-fact-sub">Letzte Phase', ru: 'dev-fact-sub">Финальная очередь', ar: 'dev-fact-sub">المرحلة الأخيرة', nl: 'dev-fact-sub">Laatste fase', pl: 'dev-fact-sub">Ostatni etap', sv: 'dev-fact-sub">Sista etappen', no: 'dev-fact-sub">Siste salgstrinn' },
  { find: 'dev-badge">Final Release', es: 'dev-badge">Última fase', fr: 'dev-badge">Dernière phase', de: 'dev-badge">Letzte Phase', ru: 'dev-badge">Финальная очередь', ar: 'dev-badge">المرحلة الأخيرة', nl: 'dev-badge">Laatste fase', pl: 'dev-badge">Ostatni etap', sv: 'dev-badge">Sista etappen', no: 'dev-badge">Siste salgstrinn' },
  { find: 'dev-fact-sub">Phase 2', es: 'dev-fact-sub">Fase 2', fr: 'dev-fact-sub">Phase 2', de: 'dev-fact-sub">Phase 2', ru: 'dev-fact-sub">Очередь 2', ar: 'dev-fact-sub">المرحلة 2', nl: 'dev-fact-sub">Fase 2', pl: 'dev-fact-sub">Etap 2', sv: 'dev-fact-sub">Fas 2', no: 'dev-fact-sub">Fase 2' },
  { find: 'dev-fact-sub">Phase 6', es: 'dev-fact-sub">Fase 6', fr: 'dev-fact-sub">Phase 6', de: 'dev-fact-sub">Phase 6', ru: 'dev-fact-sub">Очередь 6', ar: 'dev-fact-sub">المرحلة 6', nl: 'dev-fact-sub">Fase 6', pl: 'dev-fact-sub">Etap 6', sv: 'dev-fact-sub">Fas 6', no: 'dev-fact-sub">Fase 6' },
  { find: 'dev-badge">Off-plan, Private Availability', es: 'dev-badge">Sobre plano, disponibilidad privada', fr: 'dev-badge">Sur plan, disponibilité privée', de: 'dev-badge">Off-Plan, private Verfügbarkeit', ru: 'dev-badge">На стадии проекта, закрытая продажа', ar: 'dev-badge">على المخطط، إتاحة حصرية', nl: 'dev-badge">Op plan, privébeschikbaarheid', pl: 'dev-badge">Sprzedaż z planu, dostępność prywatna', sv: 'dev-badge">På ritning, privat tillgänglighet', no: 'dev-badge">På tegning, privat tilgjengelighet' },
  { find: 'dev-badge">Off-Plan', es: 'dev-badge">Sobre plano', fr: 'dev-badge">Sur plan', de: 'dev-badge">Off-Plan', ru: 'dev-badge">На стадии проекта', ar: 'dev-badge">على المخطط', nl: 'dev-badge">Op plan', pl: 'dev-badge">Sprzedaż z planu', sv: 'dev-badge">På ritning', no: 'dev-badge">På tegning' },
  { find: 'dev-badge">Key Ready', es: 'dev-badge">Listo para entrar', fr: 'dev-badge">Prêt à emménager', de: 'dev-badge">Bezugsfertig', ru: 'dev-badge">Готово к заселению', ar: 'dev-badge">جاهز للسكن', nl: 'dev-badge">Sleutelklaar', pl: 'dev-badge">Gotowe do odbioru kluczy', sv: 'dev-badge">Inflyttningsklar', no: 'dev-badge">Nøkkelferdig' },
  { find: 'dev-badge">Sea View Collection', es: 'dev-badge">Colección con vistas al mar', fr: 'dev-badge">Collection vue mer', de: 'dev-badge">Kollektion mit Meerblick', ru: 'dev-badge">Коллекция с видом на море', ar: 'dev-badge">مجموعة بإطلالة على البحر', nl: 'dev-badge">Collectie met zeezicht', pl: 'dev-badge">Kolekcja z widokiem na morze', sv: 'dev-badge">Kollektion med havsutsikt', no: 'dev-badge">Kolleksjon med sjøutsikt' },
  { find: 'dev-badge">Under Construction', es: 'dev-badge">En construcción', fr: 'dev-badge">En construction', de: 'dev-badge">Im Bau', ru: 'dev-badge">В стадии строительства', ar: 'dev-badge">قيد الإنشاء', nl: 'dev-badge">In aanbouw', pl: 'dev-badge">W budowie', sv: 'dev-badge">Under byggnation', no: 'dev-badge">Under bygging' },

  // Fixed card chrome
  entryFromKey('dev-price-label">', 'card.from'),
  entryFromKey('dev-fact-label">', 'card.delivery'),
  entryFromKey('dev-fact-label">', 'card.bedrooms'),
  entryFromKey('dev-fact-label">', 'card.size'),
  entryFromKey('dev-fact-label">', 'card.sizeInterior'),
  entryFromKey('dev-fact-label">', 'card.sizeBuilt'),
  entryFromKey('dev-fact-label">', 'card.sizeTotal'),
  entryFromKey('project-card-menu-label">', 'card.shareAria'),
  entryFromKey('project-card-menu-label">', 'card.fullscreenAria'),
  entryFromKey('dev-cta-label">', 'cta.exploreProject'),
  // The area unit follows the locale: m² in Latin script, м² in Russian, م² in Arabic.
  { find: '<span class="dev-unit">m²</span>', es: '<span class="dev-unit">m²</span>', fr: '<span class="dev-unit">m²</span>', de: '<span class="dev-unit">m²</span>', ru: '<span class="dev-unit">м²</span>', ar: '<span class="dev-unit">م²</span>', nl: '<span class="dev-unit">m²</span>', pl: '<span class="dev-unit">m²</span>', sv: '<span class="dev-unit">m²</span>', no: '<span class="dev-unit">m²</span>' }
];

// The release phase ("Current Release") now rides on the location line, in its own span, with the
// same wording the fact row used: one entry per wording, copied from the old wrapper.
CARD_CHROME_ENTRIES.push(...CARD_CHROME_ENTRIES
  .filter((entry) => entry.find.startsWith('dev-fact-sub">'))
  .map((entry) => Object.fromEntries(Object.entries(entry).map(([key, value]) => [key, String(value).replace('dev-fact-sub">', 'dev-badge-phase">')]))));

// --- derived entries -------------------------------------------------------

function projects() {
  const out = [];
  for (const slug of readdirSync(PROJECT_DIR)) {
    const file = join(PROJECT_DIR, slug, 'project.json');
    if (!existsSync(file)) continue;
    out.push(JSON.parse(readFileSync(file, 'utf8')));
  }
  return out;
}

const derived = [  // Card fact labels that render outside the badge wrapper: a build phase
  // and the on-request price. Anchored on the angle brackets so the digits
  // cannot match inside a longer string.
  { find: '>Price on request<', es: '>Precio a consultar<', fr: '>Prix sur demande<', de: '>Preis auf Anfrage<', ru: '>Цена по запросу<', ar: '>السعر عند الطلب<', nl: '>Prijs op aanvraag<', pl: '>Cena na zapytanie<', sv: '>Pris på förfrågan<', no: '>Pris på forespørsel<' },
  { find: '>Phase 1<', es: '>Fase 1<', fr: '>Phase 1<', de: '>Phase 1<', ru: '>Очередь 1<', ar: '>المرحلة 1<', nl: '>Fase 1<', pl: '>Etap 1<', sv: '>Etapp 1<', no: '>Fase 1<' },
  { find: '>Phase 2<', es: '>Fase 2<', fr: '>Phase 2<', de: '>Phase 2<', ru: '>Очередь 2<', ar: '>المرحلة 2<', nl: '>Fase 2<', pl: '>Etap 2<', sv: '>Etapp 2<', no: '>Fase 2<' },
  { find: '>Phase 6<', es: '>Fase 6<', fr: '>Phase 6<', de: '>Phase 6<', ru: '>Очередь 6<', ar: '>المرحلة 6<', nl: '>Fase 6<', pl: '>Etap 6<', sv: '>Etapp 6<', no: '>Fase 6<' },
];
const seen = new Set();
const push = (entry) => {
  if (seen.has(entry.find)) return;
  seen.add(entry.find);
  derived.push(entry);
};

for (const project of projects()) {
  const crm = project.crm || {};

  // "14 of 88 left" on the badge
  const available = toNumber(crm.availableUnits) ?? (project.availability?.units || []).length;
  const total = toNumber(crm.totalUnits);
  // Same condition as project_card.mjs and card_facts.mjs: below it the card
  // prints a bare number, which needs no translating.
  if (available > 0 && total !== undefined && total > available) {
    push(entryFromKey('dev-badge-units">', 'card.unitsLeft', { available, total }));
  }

  // The release phase, same shape as delivery: prose, per project,
  // translated through the i18n overlay. Empty on every project today, so
  // this generates nothing until the values are filled in.
  const phase = project.availability?.phase;
  if (phase) {
    const entry = { find: `dev-badge-phase">${escapeHtml(phase)}<` };
    let translated = false;
    for (const locale of LOCALES) {
      const value = project.i18n?.[locale]?.availability?.phase;
      entry[locale] = `dev-badge-phase">${escapeHtml(value || phase)}<`;
      if (value && value !== phase) translated = true;
    }
    if (translated) push(entry);
  }

  // Delivery is prose and already translated in each project's i18n
  // overlay, so the translation comes from the project rather than a string
  // key. Skipped when the locale has no overlay for it.
  const english = project.hero?.delivery;
  if (english) {
    const entry = { find: `dev-fact-value">${escapeHtml(english)}<` };
    let translated = false;
    for (const locale of LOCALES) {
      const value = project.i18n?.[locale]?.hero?.delivery;
      entry[locale] = `dev-fact-value">${escapeHtml(value || english)}<`;
      if (value && value !== english) translated = true;
    }
    if (translated) push(entry);
  }
}

// Longest first so a short string cannot eat the opening of a longer one.
derived.sort((a, b) => b.find.length - a.find.length);
CARD_CHROME_ENTRIES.push(...derived);

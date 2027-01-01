// Generates locale variants of the homepage (nueva-living-home.html -> a
// real, functioning es/index.html, fr/index.html, de/index.html,
// ru/index.html, ar/index.html) so the language switcher and every link
// that points at "<locale>/index.html" resolve to a real page instead of
// 404ing.
//
// Scope (documented, not silently partial): this script fully localizes
// the homepage's shared chrome -- nav, mobile menu, footer, language
// switcher, <html lang/dir>, hreflang, and (for Arabic) the RTL stylesheet
// and self-hosted Arabic font -- for every locale, plus the homepage's own
// hero copy, repeating content blocks (Why/Areas/Journey/About/Referral),
// and the contact form, for every locale (see HOMEPAGE_CONTENT_ENTRIES / homepageContentReplacements below
// -- any entry missing a translation for a given locale keeps the
// documented English fallback for that string rather than crashing).
// Per-project card taglines on the "Selected
// Residences" grid ARE translated for every locale that has a
// `card.description` overlay (see projectCardTaglineReplacements). Every
// non-default-locale homepage is a real, complete page (not a
// placeholder): untranslated sections simply render their existing English
// content, which is honest fallback behaviour, not a broken or empty route.
import { CARD_CHROME_ENTRIES } from './lib/card_chrome_translations.mjs';
import { replaceFooter } from './lib/site_footer.mjs';
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { LOCALES, DEFAULT_LOCALE, localeMeta, t, isRtl, localizeInternalLinks, seoTags, pageSchema, LANG_SWITCHER_SCRIPT, LANG_CHECK_ICON, LANG_CHECK_SPACER, qualifyFragmentLinks } from './lib/i18n.mjs';
import { localizeCardPrices } from './lib/prices.mjs';
import { EDITORIAL_ALT_ENTRIES } from './lib/editorial_alt_translations.mjs';
import { FILTER_OPTION_ENTRIES } from './lib/developments_page_translations.mjs';

const root = process.cwd();
const sourcePath = path.join(root, 'nueva-living-home.html');
if (!existsSync(sourcePath)) {
  console.log('nueva-living-home.html not found, skipping homepage locale build.');
  process.exit(0);
}

// Strip any switcher/hreflang/base-tag/RTL-link this script injected on a
// previous run, so re-running the build (e.g. a second local build, or a
// CI re-run) always starts from a clean English baseline instead of
// compounding duplicate injections into the source file it reads from.
function stripPriorInjections(html) {
  return html
    .replace(/<base href="\.\.\/">\n/g, '')
    .replace(/(<title>[^<]*<\/title>\n)(?:  <link rel="alternate"[^\n]*\n)*/, '$1')
    .replace(/<li><details class="lang-switcher" data-lang-switcher>[\s\S]*?<\/details><\/li>\n\s*/g, '')
    .replace(/\s*<details class="lang-switcher" data-lang-switcher>[\s\S]*?<\/details>\n(?=\s*<\/div>)/g, '\n')
    .replace(/\n\s*#nav \.lang-switcher, \.mobile-menu \.lang-switcher[\s\S]*?\.mobile-menu \.lang-switcher-option \{ color: inherit; \}\n/g, '\n')
    .replace(/\n\s*<link rel="stylesheet" href="\.\.\/assets\/liora\/liora-rtl\.css\?v=[^"]*">\n/g, '\n')
    // Matches whichever <script> contains the switcher wiring, rather
    // than anchoring on its first statement: the script gained a Guides
    // dropdown block at the top, the old anchor stopped matching, and the
    // stale copy left "data-lang-switcher" in the file -- which the
    // already-injected guard below reads as "nothing to do", silently
    // freezing every later change to this page's injected CSS.
    .replace(/\s*<script>((?:(?!<\/script>)[\s\S])*?\[data-lang-switcher\](?:(?!<\/script>)[\s\S])*?)<\/script>\n/g, '\n');
}

const source = stripPriorInjections(readFileSync(sourcePath, 'utf8'));
// Deliberately a placeholder: build_dist stamps every local asset link with a
// content hash on the finished page. This used to read `? '1' : '1'`, which
// looked like versioning but never changed, so the RTL stylesheet was frozen
// in visitors' caches.
const rtlCssVersion = 'stamped-by-build-dist';

// Exact-string replacements for the homepage's own hand-authored nav/
// footer copy (verified against the current markup). Applied globally so
// both the desktop nav and the duplicated mobile-menu list pick up the
// same translation from one entry.
function navFooterReplacements(locale) {
  return [
    ['>Developments<', `>${t('nav.developments', locale)}<`],
    ['>Areas<', `>${t('nav.areas', locale)}<`],
    ['>All Areas<', `>${t('nav.allAreas', locale)}<`],
    ['>Mijas &amp; Fuengirola<', `>${t('area.mijasFuengirola', locale)}<`],
    ['>About<', `>${t('nav.about', locale)}<`],
    ['>Advisory<', `>${t('nav.advisory', locale)}<`],
    ['>Guides<', `>${t('nav.guides', locale)}<`],
    // Guides submenu. Longer labels first so ">Buying Guides<" cannot be
    // partially rewritten by the ">Guides<" entry above it.
    ['>Buying Guides</a>', `>${t('nav.buyingGuides', locale)}</a>`],
    ['>Mortgage Calculator</a>', `>${t('nav.mortgageCalculator', locale)}</a>`],
    ['>Referral &amp; Ambassador</a>', `>${t('nav.referralAmbassador', locale)}</a>`],
    ['>Contact Us<', `>${t('nav.contactUs', locale)}<`],
    ['<span>WhatsApp Us</span>', `<span>${t('cta.whatsappUs', locale)}</span>`],
    ['<span>Email Us</span>', `<span>${t('cta.emailUs', locale)}</span>`],
    ['aria-label="Nueva Living — Home"', `aria-label="${t('nav.home', locale)}"`],
    ['aria-label="Menu"', `aria-label="${t('nav.menu', locale)}"`],
    ['New Development Advice', t('footer.about.tagline', locale)],
    ['We help international buyers find and compare new-build and off-plan homes across the Costa del Sol.', t('footer.about.text', locale)],
    ['>Company<', `>${t('footer.companyTitle', locale)}<`],
    ['>Why Nueva Living<', `>${t('footer.whyNuevaLiving', locale)}<`],
    ['>About<', `>${t('footer.about', locale)}<`],
    ['>Privacy Policy<', `>${t('footer.privacyPolicy', locale)}<`],
    ['>Legal Notice<', `>${t('footer.legalNotice', locale)}<`],
    ['>Cookie Policy<', `>${t('footer.cookiePolicy', locale)}<`],
    ['>Projects<', `>${t('footer.projectsTitle', locale)}<`],
    ['Information on this website is for general marketing purposes only and does not constitute legal, financial or investment advice. Details, prices and delivery dates are subject to change.', t('footer.disclaimer', locale)]
  ];
}

// Homepage-specific marketing copy. These are
// one-off, page-specific strings (not reused elsewhere), so -- like
// navFooterReplacements above -- they are literal [find, replace] pairs
// rather than content/i18n/strings.json keys. Translations are defined once
// per source string, across all locales, in HOMEPAGE_CONTENT_ENTRIES below;
// homepageContentReplacements(locale) simply projects that table down to
// [find, replace] pairs for the requested locale. Any entry missing a
// translation for a given locale is filtered out, so that string keeps the
// existing, documented English fallback rather than crashing.
const HOMEPAGE_CONTENT_ENTRIES = [
  ...CARD_CHROME_ENTRIES,
  // Hero
  { find: 'Independent Advice<span class="hero-eyebrow-place"> on New-Build &amp; Off-Plan Homes</span>', es: 'Asesoramiento independiente<span class="hero-eyebrow-place"> sobre obra nueva y sobre plano</span>', fr: 'Conseil indépendant<span class="hero-eyebrow-place"> en programmes neufs et sur plan</span>', de: 'Unabhängige Beratung<span class="hero-eyebrow-place"> zu Neubau und Off-Plan</span>', ru: 'Независимые консультации<span class="hero-eyebrow-place"> по новостройкам</span>', ar: 'استشارات مستقلة<span class="hero-eyebrow-place"> حول المشاريع الجديدة وقيد الإنشاء</span>', nl: 'Onafhankelijk advies<span class="hero-eyebrow-place"> over nieuwbouw en off-plan</span>', pl: 'Niezależne doradztwo<span class="hero-eyebrow-place"> w sprawie nowych inwestycji i off-plan</span>', sv: 'Oberoende rådgivning<span class="hero-eyebrow-place"> om nyproduktion och bostäder på ritning</span>', no: 'Uavhengig rådgivning<span class="hero-eyebrow-place"> om nybygg og boliger på tegning</span>' },
  { find: '>Costa del Sol New-Builds,<', es: '>Obra nueva en la Costa del Sol,<', fr: '>Immobilier neuf sur la Costa del Sol,<', de: '>Neubau an der Costa del Sol,<', ru: '>Новостройки Коста-дель-Соль:<', ar: '>مشاريع جديدة في كوستا ديل سول،<', nl: '>Nieuwbouw Costa del Sol,<', pl: '>Nowe inwestycje na Costa del Sol,<', sv: '>Nyproduktion på Costa del Sol,<', no: '>Nybygg på Costa del Sol,<' },
  { find: '>Compared Honestly<', es: '>comparada con total transparencia<', fr: '>comparé en toute transparence<', de: '>ehrlich verglichen<', ru: '>честное сравнение<', ar: '>مقارنة صريحة<', nl: '>eerlijk vergeleken<', pl: '>rzetelnie porównane<', sv: '>objektivt jämförd<', no: '>objektivt sammenlignet<' },
  { find: 'Independent, comparable detail on every new-build worth considering<span class="hero-sub-tail"> — and a straight answer on the ones that aren\'t.</span><span class="hero-sub-stop" aria-hidden="true">.</span>', es: 'Información independiente y comparable sobre cada obra nueva que merece la pena considerar<span class="hero-sub-tail">, y una respuesta clara sobre las que no.</span><span class="hero-sub-stop" aria-hidden="true">.</span>', fr: 'Des informations indépendantes et comparables sur chaque programme neuf qui mérite d\'être considéré<span class="hero-sub-tail"> — et une réponse franche sur ceux qui ne le méritent pas.</span><span class="hero-sub-stop" aria-hidden="true">.</span>', de: 'Unabhängige, vergleichbare Informationen zu jedem Neubauprojekt, das eine Überlegung wert ist<span class="hero-sub-tail"> – und eine klare Antwort zu denen, die es nicht sind.</span><span class="hero-sub-stop" aria-hidden="true">.</span>', ru: 'Независимая и сопоставимая информация о каждой стоящей новостройке<span class="hero-sub-tail"> — и прямой ответ о тех, на которые не стоит тратить время.</span><span class="hero-sub-stop" aria-hidden="true">.</span>', ar: 'معلومات مستقلة وقابلة للمقارنة عن كل مشروع جديد يستحق النظر فيه<span class="hero-sub-tail"> — وإجابة صريحة عن تلك التي لا تستحق.</span><span class="hero-sub-stop" aria-hidden="true">.</span>', nl: 'Onafhankelijke, vergelijkbare informatie over elke nieuwbouwwoning die het overwegen waard is<span class="hero-sub-tail"> — en een eerlijk antwoord over de woningen die dat niet zijn.</span><span class="hero-sub-stop" aria-hidden="true">.</span>', pl: 'Niezależne, porównywalne informacje o każdej nowej inwestycji wartej rozważenia<span class="hero-sub-tail"> — i szczera odpowiedź o tych, które nie są tego warte.</span><span class="hero-sub-stop" aria-hidden="true">.</span>', sv: 'Oberoende och jämförbara uppgifter om varje nyproduktionsprojekt som är värt att överväga<span class="hero-sub-tail"> — och en tydlig bedömning av dem som inte är det.</span><span class="hero-sub-stop" aria-hidden="true">.</span>', no: 'Uavhengig og sammenlignbar informasjon om alle nybyggprosjekter som fortjener oppmerksomhet<span class="hero-sub-tail"> — og en tydelig vurdering av dem som ikke gjør det.</span><span class="hero-sub-stop" aria-hidden="true">.</span>' },
  { find: '<span>Location</span>', es: `<span>${t('common.location', 'es')}</span>`, fr: `<span>${t('common.location', 'fr')}</span>`, de: `<span>${t('common.location', 'de')}</span>`, ru: `<span>${t('common.location', 'ru')}</span>`, ar: `<span>${t('common.location', 'ar')}</span>`, nl: `<span>${t('common.location', 'nl')}</span>`, pl: `<span>${t('common.location', 'pl')}</span>`, sv: `<span>${t('common.location', 'sv')}</span>`, no: `<span>${t('common.location', 'no')}</span>` },
  { find: '<span>Type</span>', es: `<span>${t('common.type', 'es')}</span>`, fr: `<span>${t('common.type', 'fr')}</span>`, de: `<span>${t('common.type', 'de')}</span>`, ru: `<span>${t('common.type', 'ru')}</span>`, ar: `<span>${t('common.type', 'ar')}</span>`, nl: `<span>${t('common.type', 'nl')}</span>`, pl: `<span>${t('common.type', 'pl')}</span>`, sv: `<span>${t('common.type', 'sv')}</span>`, no: `<span>${t('common.type', 'no')}</span>` },
  { find: '<span>Price</span>', es: `<span>${t('common.price', 'es')}</span>`, fr: `<span>${t('common.price', 'fr')}</span>`, de: `<span>${t('common.price', 'de')}</span>`, ru: `<span>${t('common.price', 'ru')}</span>`, ar: `<span>${t('common.price', 'ar')}</span>`, nl: `<span>${t('common.price', 'nl')}</span>`, pl: `<span>${t('common.price', 'pl')}</span>`, sv: `<span>${t('common.price', 'sv')}</span>`, no: `<span>${t('common.price', 'no')}</span>` },
  { find: '<span>Completion</span>', es: `<span>${t('cinematic.completion', 'es')}</span>`, fr: `<span>${t('cinematic.completion', 'fr')}</span>`, de: `<span>${t('cinematic.completion', 'de')}</span>`, ru: `<span>${t('cinematic.completion', 'ru')}</span>`, ar: `<span>${t('cinematic.completion', 'ar')}</span>`, nl: `<span>${t('cinematic.completion', 'nl')}</span>`, pl: `<span>${t('cinematic.completion', 'pl')}</span>`, sv: `<span>${t('cinematic.completion', 'sv')}</span>`, no: `<span>${t('cinematic.completion', 'no')}</span>` },
  { find: '<span>Search</span>', es: `<span>${t('cta.search', 'es')}</span>`, fr: `<span>${t('cta.search', 'fr')}</span>`, de: `<span>${t('cta.search', 'de')}</span>`, ru: `<span>${t('cta.search', 'ru')}</span>`, ar: `<span>${t('cta.search', 'ar')}</span>`, nl: `<span>${t('cta.search', 'nl')}</span>`, pl: `<span>${t('cta.search', 'pl')}</span>`, sv: `<span>${t('cta.search', 'sv')}</span>`, no: `<span>${t('cta.search', 'no')}</span>` },
  { find: 'aria-label="Search new developments"', es: `aria-label="${t('cta.search', 'es')}"`, fr: `aria-label="${t('cta.search', 'fr')}"`, de: `aria-label="${t('cta.search', 'de')}"`, ru: `aria-label="${t('cta.search', 'ru')}"`, ar: `aria-label="${t('cta.search', 'ar')}"`, nl: `aria-label="${t('cta.search', 'nl')}"`, pl: `aria-label="${t('cta.search', 'pl')}"`, sv: `aria-label="${t('cta.search', 'sv')}"`, no: `aria-label="${t('cta.search', 'no')}"` },
  { find: '>Explore Developments<', es: '>Ver promociones<', fr: '>Découvrir les Programmes<', de: '>Neubauprojekte entdecken<', ru: '>Смотреть новостройки<', ar: '>استكشاف المشاريع<', nl: '>Projecten ontdekken<', pl: '>Zobacz inwestycje<', sv: '>Utforska projekten<', no: '>Utforsk prosjektene<' },
  // Hero search bar: price bands and the completion field are unique to
  // this form (simplified price bands to match the real slider bounds,
  // and a combined status+year list) -- not shared with any existing
  // table, so translated fresh rather than reused.
  { find: '<option value="">Any price</option>', es: '<option value="">Cualquier precio</option>', fr: '<option value="">Tous les prix</option>', de: '<option value="">Beliebiger Preis</option>', ru: '<option value="">Любая цена</option>', ar: '<option value="">أي سعر</option>', nl: '<option value="">Elke prijs</option>', pl: '<option value="">Dowolna cena</option>', sv: '<option value="">Alla priser</option>', no: '<option value="">Alle priser</option>' },
  { find: '<option value="0-750000">Up to €750,000</option>', es: '<option value="0-750000">Hasta 750.000 €</option>', fr: '<option value="0-750000">Jusqu\'à 750 000 €</option>', de: '<option value="0-750000">Bis 750.000 €</option>', ru: '<option value="0-750000">До 750 000 €</option>', ar: '<option value="0-750000">حتى 750,000 €</option>', nl: '<option value="0-750000">Tot € 750.000</option>', pl: '<option value="0-750000">Do 750 000 €</option>', sv: '<option value="0-750000">Upp till 750 000 €</option>', no: '<option value="0-750000">Opptil 750 000 €</option>' },
  { find: '<option value="750000-1500000">€750,000 – €1.5M</option>', es: '<option value="750000-1500000">750.000 € – 1,5 M€</option>', fr: '<option value="750000-1500000">750 000 € – 1,5 M€</option>', de: '<option value="750000-1500000">750.000 € – 1,5 Mio. €</option>', ru: '<option value="750000-1500000">750 000 € – 1,5 млн €</option>', ar: '<option value="750000-1500000">750,000 € – 1.5 مليون €</option>', nl: '<option value="750000-1500000">€ 750.000 – € 1,5 mln</option>', pl: '<option value="750000-1500000">750 000 € – 1,5 mln €</option>', sv: '<option value="750000-1500000">750 000 € – 1,5 mn €</option>', no: '<option value="750000-1500000">750 000 € – 1,5 mill. €</option>' },
  { find: '<option value="1500000-">€1.5M+</option>', es: '<option value="1500000-">1,5 M€+</option>', fr: '<option value="1500000-">1,5 M€+</option>', de: '<option value="1500000-">1,5 Mio. €+</option>', ru: '<option value="1500000-">1,5 млн €+</option>', ar: '<option value="1500000-">+1.5 مليون €</option>', nl: '<option value="1500000-">€ 1,5 mln+</option>', pl: '<option value="1500000-">1,5 mln €+</option>', sv: '<option value="1500000-">1,5 mn €+</option>', no: '<option value="1500000-">1,5 mill. €+</option>' },
  { find: '<option value="">Any stage</option>', es: '<option value="">Cualquier fecha de entrega</option>', fr: '<option value="">Toutes les échéances</option>', de: '<option value="">Beliebiger Zeitpunkt</option>', ru: '<option value="">Любой срок</option>', ar: '<option value="">أي موعد تسليم</option>', nl: '<option value="">Elke opleverdatum</option>', pl: '<option value="">Dowolny termin</option>', sv: '<option value="">Alla tidpunkter</option>', no: '<option value="">Alle tidspunkter</option>' },
  { find: '<option value="status:completed">Key-ready</option>', es: '<option value="status:completed">Listo para entrar</option>', fr: '<option value="status:completed">Prêt à emménager</option>', de: '<option value="status:completed">Bezugsfertig</option>', ru: '<option value="status:completed">Готово к заселению</option>', ar: '<option value="status:completed">جاهز للسكن</option>', nl: '<option value="status:completed">Sleutelklaar</option>', pl: '<option value="status:completed">Gotowe do odbioru kluczy</option>', sv: '<option value="status:completed">Inflyttningsklar</option>', no: '<option value="status:completed">Nøkkelferdig</option>' },
  { find: '<option value="status:under_construction">Under construction</option>', es: '<option value="status:under_construction">En construcción</option>', fr: '<option value="status:under_construction">En construction</option>', de: '<option value="status:under_construction">Im Bau</option>', ru: '<option value="status:under_construction">В стадии строительства</option>', ar: '<option value="status:under_construction">قيد الإنشاء</option>', nl: '<option value="status:under_construction">In aanbouw</option>', pl: '<option value="status:under_construction">W budowie</option>', sv: '<option value="status:under_construction">Under byggnation</option>', no: '<option value="status:under_construction">Under bygging</option>' },
  { find: '<option value="status:off_plan">Off-plan</option>', es: '<option value="status:off_plan">Sobre plano</option>', fr: '<option value="status:off_plan">Sur plan</option>', de: '<option value="status:off_plan">Off-Plan</option>', ru: '<option value="status:off_plan">На стадии проекта</option>', ar: '<option value="status:off_plan">على المخطط</option>', nl: '<option value="status:off_plan">Op plan</option>', pl: '<option value="status:off_plan">Sprzedaż z planu</option>', sv: '<option value="status:off_plan">På ritning</option>', no: '<option value="status:off_plan">På tegning</option>' },
  { find: '<option value="year:2029">2029 or later</option>', es: '<option value="year:2029">2029 o posterior</option>', fr: '<option value="year:2029">2029 ou plus tard</option>', de: '<option value="year:2029">2029 oder später</option>', ru: '<option value="year:2029">2029 или позже</option>', ar: '<option value="year:2029">2029 أو لاحقًا</option>', nl: '<option value="year:2029">2029 of later</option>', pl: '<option value="year:2029">2029 lub później</option>', sv: '<option value="year:2029">2029 eller senare</option>', no: '<option value="year:2029">2029 eller senere</option>' },
  ...FILTER_OPTION_ENTRIES,
  // The button opens WhatsApp. It said "Call Us" and never placed a call.
  { find: '>WhatsApp Us</a>', es: '>WhatsApp</a>', fr: '>WhatsApp</a>', de: '>WhatsApp</a>', ru: '>WhatsApp</a>', ar: '>واتساب</a>', nl: '>WhatsApp</a>', pl: '>WhatsApp</a>', sv: '>WhatsApp</a>', no: '>WhatsApp</a>' },
  { find: '<span>Scroll</span>', es: '<span>Desplácese</span>', fr: '<span>Défiler</span>', de: '<span>Scrollen</span>', ru: '<span>Прокрутите</span>', ar: '<span>مرر للأسفل</span>', nl: '<span>Scroll</span>', pl: '<span>Przewiń</span>', sv: '<span>Scrolla</span>', no: '<span>Scroll</span>' },
  // Credibility strip
  { find: '>Developers We Work With<', es: '>Promotoras con las que trabajamos<', fr: '>Promoteurs avec qui nous collaborons<', de: '>Bauträger, mit denen wir zusammenarbeiten<', ru: '>Застройщики, с которыми мы работаем<', ar: '>المطورون الذين نتعامل معهم<', nl: '>Bouwbedrijven waarmee wij samenwerken<', pl: '>Deweloperzy, z którymi współpracujemy<', sv: '>Exploatörer vi samarbetar med<', no: '>Utbyggere vi samarbeider med<' },
  // The > and < are anchors, not decoration: they pin the match to the tag
  // boundary so "Costa del Sol Areas" is not replaced anywhere else. A value
  // that omits them does not translate the label, it deletes the delimiters --
  // the opening span loses its ">" and the closing tag its "<". nl, pl, sv and
  // no did exactly that, so four homepages printed "7" with no label under it
  // for as long as the entry has existed. audit_site_consistency now checks
  // every anchored entry, and the built pages for a closing tag missing its
  // "<", because the browser does not complain about either.
  { find: '>Costa del Sol Areas<', es: '>Zonas de la Costa del Sol<', fr: '>Secteurs de la Costa del Sol<', de: '>Lagen an der Costa del Sol<', ru: '>Районы Коста-дель-Соль<', ar: '>مناطق كوستا ديل سول<', nl: ">Regio's aan de Costa del Sol<", pl: '>Regiony Costa del Sol<', sv: '>Områden på Costa del Sol<', no: '>Områder på Costa del Sol<' },
  { find: '>New Builds Only<', es: '>Solo obra nueva<', fr: '>Uniquement des biens neufs<', de: '>Ausschließlich Neubauten<', ru: '>Только новостройки<', ar: '>عقارات جديدة فقط<', nl: '>Uitsluitend nieuwbouw<', pl: '>Wyłącznie nowe inwestycje<', sv: '>Endast nybyggnation<', no: '>Kun nybygg<' },
  { find: '>One-to-One Buyer Support<', es: '>Acompañamiento personalizado<', fr: '>Accompagnement personnalisé<', de: '>Persönliche Käuferbetreuung<', ru: '>Персональное сопровождение покупателя<', ar: '>دعم شخصي للمشتري<', nl: '>Persoonlijke begeleiding voor kopers<', pl: '>Indywidualne wsparcie dla kupujących<', sv: '>Personlig köpvägledning<', no: '>Personlig kjøperoppfølging<' },
  // Developments section chrome
  { find: '<span class="label">Selected Residences</span>', es: '<span class="label">Viviendas seleccionadas</span>', fr: '<span class="label">Résidences Sélectionnées</span>', de: '<span class="label">Ausgewählte Residenzen</span>', ru: '<span class="label">Избранные резиденции</span>', ar: '<span class="label">مساكن مختارة</span>', nl: '<span class="label">Geselecteerde residenties</span>', pl: '<span class="label">Wybrane rezydencje</span>', sv: '<span class="label">Utvalda bostäder</span>', no: '<span class="label">Utvalgte residenser</span>' },
  { find: '<h2 class="section-title">Selected New<br><em>Residences</em></h2>', es: '<h2 class="section-title">Nuevas viviendas<br><em>seleccionadas</em></h2>', fr: '<h2 class="section-title">Résidences Neuves<br><em>Sélectionnées</em></h2>', de: '<h2 class="section-title">Ausgewählte neue<br><em>Residenzen</em></h2>', ru: '<h2 class="section-title">Лучшие новые<br><em>резиденции</em></h2>', ar: '<h2 class="section-title">مساكن جديدة<br><em>مختارة</em></h2>', nl: '<h2 class="section-title">Geselecteerde nieuwe<br><em>residenties</em></h2>', pl: '<h2 class="section-title">Wybrane nowe<br><em>rezydencje</em></h2>', sv: '<h2 class="section-title">Utvalda nya<br><em>bostäder</em></h2>', no: '<h2 class="section-title">Utvalgte nye<br><em>residenser</em></h2>' },
  // Why section
  { find: 'Why New Development</span>', es: 'Por qué comprar obra nueva</span>', fr: 'Pourquoi un bien neuf</span>', de: 'Warum ein Neubau</span>', ru: 'Почему новостройка</span>', ar: 'لماذا المشروع الجديد</span>', nl: 'Waarom nieuwbouw</span>', pl: 'Dlaczego nowa inwestycja</span>', sv: 'Varför nybyggd bostad</span>', no: 'Hvorfor nybygg</span>' },
  { find: 'The Advantages of<br><em>Buying New</em>', es: 'Las ventajas de<br><em>comprar nuevo</em>', fr: "Les Avantages d'<br><em>Acheter Neuf</em>", de: 'Die Vorteile des<br><em>Neubaukaufs</em>', ru: 'Преимущества<br><em>покупки новостройки</em>', ar: 'مزايا<br><em>شراء العقار الجديد</em>', nl: 'De voordelen van<br><em>nieuwbouw kopen</em>', pl: 'Zalety<br><em>zakupu nowej nieruchomości</em>', sv: 'Fördelarna med<br><em>att köpa nybyggt</em>', no: 'Fordelene ved<br><em>å kjøpe nybygg</em>' },
  { find: '<h3>Modern Design &amp; Energy Efficiency</h3>', es: '<h3>Diseño moderno y eficiencia energética</h3>', fr: '<h3>Design moderne et efficacité énergétique</h3>', de: '<h3>Modernes Design & Energieeffizienz</h3>', ru: '<h3>Современный дизайн и энергоэффективность</h3>', ar: '<h3>تصميم عصري وكفاءة في استهلاك الطاقة</h3>', nl: '<h3>Modern ontwerp en energie-efficiëntie</h3>', pl: '<h3>Nowoczesny design i efektywność energetyczna</h3>', sv: '<h3>Modern design och energieffektiva hem</h3>', no: '<h3>Moderne design & energieffektivitet</h3>' },
  { find: '<p>Modern layouts, better energy ratings, smart-home features and up-to-date materials come as standard in many new projects.</p>', es: '<p>Distribuciones modernas, mejores calificaciones energéticas, domótica y materiales actuales vienen de serie en muchas promociones nuevas.</p>', fr: '<p>Des agencements modernes, de meilleures performances énergétiques, la domotique et des matériaux actuels sont la norme dans de nombreux nouveaux programmes.</p>', de: '<p>Moderne Grundrisse, bessere Energiewerte, Smart-Home-Funktionen und aktuelle Materialien gehören bei vielen Neubauprojekten zum Standard.</p>', ru: '<p>Современные планировки, более высокие энергетические характеристики, технологии умного дома и актуальные материалы — стандарт для многих новых проектов.</p>', ar: '<p>تُعد التصميمات الحديثة وتصنيفات الطاقة الأفضل وميزات المنزل الذكي والمواد الحديثة معايير أساسية في العديد من المشاريع الجديدة.</p>', nl: '<p>Moderne indelingen, betere energielabels, domotica en actuele materialen zijn in veel nieuwbouwprojecten standaard.</p>', pl: '<p>Nowoczesne układy pomieszczeń, wyższe klasy energetyczne, funkcje inteligentnego domu i aktualne materiały to standard w wielu nowych inwestycjach.</p>', sv: '<p>Moderna planlösningar, bättre energiklasser, smarta hem-funktioner och aktuella material ingår som standard i många nya projekt.</p>', no: '<p>Moderne planløsninger, bedre energimerking, smarthusfunksjoner og oppdaterte materialer er standard i mange nye prosjekter.</p>' },
  { find: '<h3>Flexible Payment Structures</h3>', es: '<h3>Planes de pago flexibles</h3>', fr: '<h3>Modalités de paiement flexibles</h3>', de: '<h3>Flexible Zahlungspläne</h3>', ru: '<h3>Гибкие схемы оплаты</h3>', ar: '<h3>خطط سداد مرنة</h3>', nl: '<h3>Flexibele betalingsstructuren</h3>', pl: '<h3>Elastyczne plany płatności</h3>', sv: '<h3>Flexibla betalningsplaner</h3>', no: '<h3>Fleksible betalingsplaner</h3>' },
  { find: '<p>Payments are usually split across the build, making it easier to plan your finances before completion.</p>', es: '<p>Los pagos suelen fraccionarse a lo largo de la construcción, lo que facilita planificar sus finanzas antes de la entrega.</p>', fr: "<p>Les paiements sont généralement échelonnés tout au long de la construction, ce qui facilite la planification financière avant la livraison.</p>", de: '<p>Die Zahlungen werden in der Regel über die Bauzeit verteilt, was die Finanzplanung vor der Fertigstellung erleichtert.</p>', ru: '<p>Платежи обычно распределяются на протяжении всего строительства, что упрощает финансовое планирование до завершения проекта.</p>', ar: '<p>عادةً ما تُقسَّم الدفعات على مراحل البناء، مما يسهّل التخطيط المالي قبل التسليم.</p>', nl: '<p>Betalingen worden meestal gespreid over de bouwperiode, waardoor u uw financiën eenvoudiger kunt plannen vóór de oplevering.</p>', pl: '<p>Płatności są zazwyczaj rozłożone na etapy budowy, co ułatwia zaplanowanie finansów przed odbiorem nieruchomości.</p>', sv: '<p>Betalningarna delas oftast upp under byggtiden, vilket gör det lättare att planera er ekonomi inför tillträdet.</p>', no: '<p>Betalingene fordeles vanligvis over byggeperioden, noe som gjør det enklere å planlegge økonomien før overtakelse.</p>' },
  { find: '<h3>Developer Warranties</h3>', es: '<h3>Garantías de la promotora</h3>', fr: '<h3>Garanties du Promoteur</h3>', de: '<h3>Bauträgergarantien</h3>', ru: '<h3>Гарантии застройщика</h3>', ar: '<h3>ضمانات المطور</h3>', nl: '<h3>Garanties van de ontwikkelaar</h3>', pl: '<h3>Gwarancje dewelopera</h3>', sv: '<h3>Exploatörens garantier</h3>', no: '<h3>Utbyggers garantier</h3>' },
  { find: '<p>New homes come with building guarantees and warranties that you would not normally get with a resale property.</p>', es: '<p>Las viviendas nuevas incluyen garantías de construcción que normalmente no obtendría con una propiedad de reventa.</p>', fr: "<p>Les logements neufs bénéficient de garanties de construction que vous n'obtiendriez normalement pas avec un bien de revente.</p>", de: '<p>Neubauten verfügen über Baugarantien, die Sie bei einer Bestandsimmobilie normalerweise nicht erhalten.</p>', ru: '<p>Новые дома предоставляются со строительными гарантиями, которых обычно нет при покупке вторичной недвижимости.</p>', ar: '<p>تأتي المنازل الجديدة بضمانات بناء لا تحصل عليها عادةً عند شراء عقار قديم.</p>', nl: '<p>Nieuwbouwwoningen worden geleverd met bouwgaranties die u doorgaans niet krijgt bij een bestaande woning.</p>', pl: '<p>Nowe domy objęte są gwarancjami budowlanymi, których zwykle nie otrzymuje się przy zakupie nieruchomości z rynku wtórnego.</p>', sv: '<p>Nybyggda bostäder levereras med byggarantier som ni normalt inte får vid köp av en begagnad bostad.</p>', no: '<p>Nybygg leveres med byggegarantier som du normalt ikke får ved kjøp av brukt bolig.</p>' },
  { find: '<h3>Rental &amp; Resale Potential</h3>', es: '<h3>Potencial de alquiler y reventa</h3>', fr: '<h3>Potentiel locatif et de revente</h3>', de: '<h3>Vermietungs- und Wiederverkaufspotenzial</h3>', ru: '<h3>Потенциал аренды и перепродажи</h3>', ar: '<h3>إمكانات التأجير وإعادة البيع</h3>', nl: '<h3>Verhuur- en doorverkooppotentieel</h3>', pl: '<h3>Potencjał wynajmu i odsprzedaży</h3>', sv: '<h3>Uthyrnings- och vidareförsäljningspotential</h3>', no: '<h3>Utleie- og videresalgspotensial</h3>' },
  { find: '<p>The right new build can be attractive to future buyers and renters, especially when the location and unit choice are strong.</p>', es: '<p>La vivienda nueva adecuada puede resultar atractiva para futuros compradores e inquilinos, sobre todo cuando la ubicación y la elección de la vivienda son acertadas.</p>', fr: "<p>Le bien neuf idéal peut séduire de futurs acheteurs et locataires, en particulier lorsque l'emplacement et le choix du bien sont judicieux.</p>", de: '<p>Die richtige Neubauimmobilie kann für künftige Käufer und Mieter attraktiv sein, insbesondere bei einer starken Lage und Einheitenwahl.</p>', ru: '<p>Правильно выбранная новостройка может быть привлекательна для будущих покупателей и арендаторов, особенно при удачном расположении и выборе объекта.</p>', ar: '<p>يمكن أن يكون العقار الجديد المناسب جذابًا للمشترين والمستأجرين المستقبليين، خاصة عند اختيار موقع ووحدة مميزين.</p>', nl: '<p>De juiste nieuwbouwwoning kan aantrekkelijk zijn voor toekomstige kopers en huurders, vooral bij een sterke ligging en woningkeuze.</p>', pl: '<p>Odpowiednio wybrana nowa nieruchomość może być atrakcyjna dla przyszłych nabywców i najemców, zwłaszcza przy dobrej lokalizacji i trafnym wyborze lokalu.</p>', sv: '<p>Rätt nybyggd bostad kan attrahera framtida köpare och hyresgäster, särskilt när läget och val av bostad är starkt.</p>', no: '<p>Det rette nybygget kan være attraktivt for fremtidige kjøpere og leietakere, spesielt når beliggenheten er sterk og enhetsvalget er godt.</p>' },
  { find: '<h3>Early-Phase Pricing</h3>', es: '<h3>Precios de primera fase</h3>', fr: '<h3>Tarifs de première phase</h3>', de: '<h3>Frühphasenpreise</h3>', ru: '<h3>Цены ранней фазы</h3>', ar: '<h3>أسعار المرحلة المبكرة</h3>', nl: '<h3>Prijzen in de vroege fase</h3>', pl: '<h3>Ceny na wczesnym etapie</h3>', sv: '<h3>Priser i tidig fas</h3>', no: '<h3>Priser i tidlig fase</h3>' },
  { find: '<p>Buying earlier often gives you a better choice of views, layouts and payment plans. We help you weigh that against the build timeline and risk.</p>', es: '<p>Comprar en una fase temprana suele ofrecer mejor elección de vistas, distribuciones y planes de pago. Le ayudamos a valorarlo frente al plazo de construcción y el riesgo.</p>', fr: "<p>Acheter tôt vous offre souvent un meilleur choix de vues, d'agencements et de plans de paiement. Nous vous aidons à mettre cela en balance avec le calendrier de construction et le risque.</p>", de: '<p>Ein früherer Kauf bietet oft eine bessere Auswahl an Ausblicken, Grundrissen und Zahlungsplänen. Wir helfen Ihnen, dies gegen Bauzeit und Risiko abzuwägen.</p>', ru: '<p>Более ранняя покупка часто даёт лучший выбор видов, планировок и схем оплаты. Мы поможем соотнести это со сроками строительства и рисками.</p>', ar: '<p>غالبًا ما يمنحك الشراء المبكر خيارات أفضل من الإطلالات والتصاميم وخطط السداد. نساعدك على موازنة ذلك مع الجدول الزمني للبناء والمخاطر المرتبطة به.</p>', nl: '<p>Vroeg kopen geeft u vaak een betere keuze in uitzicht, indeling en betalingsplannen. Wij helpen u dit af te wegen tegen de bouwtermijn en het risico.</p>', pl: '<p>Wcześniejszy zakup często daje lepszy wybór widoków, układów i planów płatności. Pomagamy Państwu zestawić to z harmonogramem budowy i ryzykiem.</p>', sv: '<p>Att köpa tidigt ger er ofta ett bättre urval av utsikt, planlösningar och betalningsplaner. Vi hjälper er att väga detta mot byggtid och risk.</p>', no: '<p>Å kjøpe tidlig gir deg ofte et bedre utvalg av utsikt, planløsninger og betalingsplaner. Vi hjelper deg med å veie dette opp mot byggetid og risiko.</p>' },
  // Areas section
  { find: '<span class="label reveal">Locations We Cover</span>', es: '<span class="label reveal">Zonas donde trabajamos</span>', fr: '<span class="label reveal">Secteurs que nous couvrons</span>', de: '<span class="label reveal">Lagen, die wir abdecken</span>', ru: '<span class="label reveal">Районы, с которыми мы работаем</span>', ar: '<span class="label reveal">المناطق التي نغطيها</span>', nl: '<span class="label reveal">Regio\'s waarin wij actief zijn</span>', pl: '<span class="label reveal">Lokalizacje, w których działamy</span>', sv: '<span class="label reveal">Områden vi täcker</span>', no: '<span class="label reveal">Områder vi dekker</span>' },
  { find: 'The Costa del Sol<br><em>Area by Area</em>', es: 'La Costa del Sol<br><em>zona a zona</em>', fr: 'La Costa del Sol<br><em>Secteur par secteur</em>', de: 'Die Costa del Sol<br><em>Lage für Lage</em>', ru: 'Коста-дель-Соль<br><em>район за районом</em>', ar: 'كوستا ديل سول<br><em>منطقة تلو الأخرى</em>', nl: 'De Costa del Sol<br><em>regio voor regio</em>', pl: 'Costa del Sol<br><em>region po regionie</em>', sv: 'Costa del Sol<br><em>område för område</em>', no: 'Costa del Sol<br><em>område for område</em>' },
  { find: "Marbella brings together beaches, restaurants, international schools and some of the coast's most sought-after addresses.", es: 'Marbella reúne playas, restaurantes, colegios internacionales y algunas de las direcciones más solicitadas de la costa.', fr: 'Marbella réunit plages, restaurants, écoles internationales et certaines des adresses les plus prisées de la côte.', de: 'Marbella vereint Strände, Restaurants, internationale Schulen und einige der begehrtesten Adressen der Küste.', ru: 'Марбелья объединяет пляжи, рестораны, международные школы и одни из самых престижных адресов побережья.', ar: 'تجمع ماربيا بين الشواطئ والمطاعم والمدارس الدولية وبعض أكثر العناوين رواجًا على الساحل.', nl: 'Marbella combineert stranden, restaurants, internationale scholen en enkele van de meest gewilde adressen van de kust.', pl: 'Marbella łączy plaże, restauracje, szkoły międzynarodowe i jedne z najbardziej pożądanych adresów na wybrzeżu.', sv: 'Marbella förenar stränder, restauranger, internationella skolor och några av kustens mest eftertraktade adresser.', no: 'Marbella forener strender, restauranter, internasjonale skoler og noen av kystens mest ettertraktede adresser.' },
  { find: 'Estepona has grown quickly, with better public spaces, new projects and a more relaxed feel than central Marbella.', es: 'Estepona ha crecido rápidamente, con mejores espacios públicos, nuevas promociones y un ambiente más tranquilo que el centro de Marbella.', fr: "Estepona s'est développée rapidement, avec des espaces publics améliorés, de nouveaux programmes et une ambiance plus détendue que le centre de Marbella.", de: 'Estepona hat sich schnell entwickelt, mit besseren öffentlichen Räumen, neuen Projekten und einer entspannteren Atmosphäre als im Zentrum Marbellas.', ru: 'Эстепона быстро развивается: здесь появились более благоустроенные общественные пространства, новые проекты и более спокойная атмосфера, чем в центре Марбельи.', ar: 'شهدت إستيبونا نموًا سريعًا، مع مساحات عامة أفضل ومشاريع جديدة وأجواء أكثر هدوءًا من وسط ماربيا.', nl: 'Estepona is snel gegroeid, met betere openbare ruimtes, nieuwe projecten en een rustiger sfeer dan het centrum van Marbella.', pl: 'Estepona rozwija się szybko, oferując lepsze przestrzenie publiczne, nowe inwestycje i bardziej spokojną atmosferę niż centrum Marbelli.', sv: 'Estepona har vuxit snabbt, med bättre offentliga miljöer, nya projekt och en lugnare känsla än centrala Marbella.', no: 'Estepona har vokst raskt, med bedre offentlige rom, nye prosjekter og en roligere atmosfære enn sentrale Marbella.' },
  { find: 'San Pedro is a working town beside Puerto Banús, with a market, schools and a long beach boulevard rather than a resort strip.', es: 'San Pedro es un pueblo que funciona todo el año junto a Puerto Banús, con mercado, colegios y un largo bulevar hasta la playa, no una zona turística.', fr: "San Pedro est une vraie ville à côté de Puerto Banús, avec son marché, ses écoles et un long boulevard jusqu'à la plage plutôt qu'une enfilade de commerces touristiques.", de: 'San Pedro ist eine Stadt, in der das ganze Jahr gelebt wird, neben Puerto Banús, mit Markt, Schulen und einem langen Boulevard zum Strand statt einer Ferienmeile.', ru: 'Сан-Педро — настоящий город рядом с Пуэрто-Банусом: рынок, школы и длинный бульвар к пляжу вместо курортной полосы.', ar: 'سان بيدرو بلدة تعيش طوال العام إلى جوار بويرتو بانوس، فيها سوق ومدارس وممشى طويل حتى الشاطئ بدل شريط سياحي.', nl: 'San Pedro is een echte stad naast Puerto Banús, met een markt, scholen en een lange boulevard naar het strand in plaats van een toeristenstrook.', pl: 'San Pedro to prawdziwe miasteczko obok Puerto Banús, z targiem, szkołami i długim bulwarem nad morze zamiast kurortowej promenady.', sv: 'San Pedro är en stad som lever året om intill Puerto Banús, med saluhall, skolor och en lång strandpromenad i stället för en turiststräcka.', no: 'San Pedro er en by som lever hele året ved siden av Puerto Banús, med marked, skoler og en lang strandpromenade i stedet for en turiststripe.' },
  { find: 'Casares is three places at once: a hilltop white village, a golf valley and a low-rise coastal strip, all quieter than central Marbella.', es: 'Casares son tres lugares a la vez: un pueblo blanco en lo alto, un valle de golf y una franja costera de baja altura, todos más tranquilos que el centro de Marbella.', fr: "Casares, c'est trois lieux à la fois : un village blanc perché, une vallée de golf et une bande côtière de faible hauteur, tous plus calmes que le centre de Marbella.", de: 'Casares ist drei Orte zugleich: ein weißes Bergdorf, ein Golftal und ein flach bebauter Küstenstreifen, alle ruhiger als das Zentrum Marbellas.', ru: 'Касарес — это сразу три места: белая деревня на вершине холма, гольф-долина и малоэтажная прибрежная полоса, и все спокойнее центра Марбельи.', ar: 'كاساريس ثلاثة أماكن في آن واحد: قرية بيضاء على قمة تل، ووادٍ للغولف، وشريط ساحلي منخفض الارتفاع، وكلها أهدأ من وسط ماربيا.', nl: 'Casares is drie plekken tegelijk: een wit dorp op de heuveltop, een golfvallei en een laagbouwstrook aan zee, alle rustiger dan het centrum van Marbella.', pl: 'Casares to trzy miejsca naraz: białe miasteczko na szczycie wzgórza, dolina golfowa i niska zabudowa przy morzu — wszystkie spokojniejsze niż centrum Marbelli.', sv: 'Casares är tre platser på en gång: en vit by på krönet, en golfdal och en låg kuststräcka, alla lugnare än centrala Marbella.', no: 'Casares er tre steder på én gang: en hvit landsby på toppen, en golfdal og en lav kyststripe, alle roligere enn sentrale Marbella.' },
  { find: 'Benahavís is known for privacy, hillside views, golf and gated communities close to Marbella.', es: 'Benahavís es conocido por su privacidad, vistas a la montaña, golf y urbanizaciones cerradas cerca de Marbella.', fr: 'Benahavís est réputée pour son intimité, ses vues sur les collines, le golf et ses résidences fermées à proximité de Marbella.', de: 'Benahavís ist bekannt für Privatsphäre, Ausblicke auf die Hügel, Golf und geschlossene Wohnanlagen nahe Marbella.', ru: 'Бенаавис известен уединённостью, видами на холмы, гольф-полями и закрытыми резиденциями недалеко от Марбельи.', ar: 'تشتهر بيناهافيس بالخصوصية وإطلالات التلال والغولف والمجمعات السكنية المسورة القريبة من ماربيا.', nl: 'Benahavís staat bekend om privacy, uitzicht over de heuvels, golf en beveiligde woonwijken dicht bij Marbella.', pl: 'Benahavís znane jest z prywatności, widoków na wzgórza, pól golfowych i strzeżonych osiedli w pobliżu Marbelli.', sv: 'Benahavís är känt för avskildhet, utsikt över kullarna, golf och inhägnade bostadsområden nära Marbella.', no: 'Benahavís er kjent for privatliv, utsikt over åsene, golf og gjerdede boligområder nær Marbella.' },
  { find: 'Nueva Andalucía puts golf, restaurants and Puerto Banús close by, making it a practical base for holidays or longer stays.', es: 'Nueva Andalucía tiene el golf, los restaurantes y Puerto Banús cerca, lo que la convierte en una base práctica para vacaciones o estancias largas.', fr: "Nueva Andalucía place le golf, les restaurants et Puerto Banús à proximité, ce qui en fait une base pratique pour des vacances ou des séjours plus longs.", de: 'Nueva Andalucía bietet Golf, Restaurants und Puerto Banús in unmittelbarer Nähe und ist damit eine praktische Basis für Urlaub oder längere Aufenthalte.', ru: 'Нуэва-Андалусия находится рядом с полями для гольфа, ресторанами и Пуэрто-Банус, что делает её удобной базой для отдыха или длительного пребывания.', ar: 'تجمع نويفا أندلوثيا بين ملاعب الغولف والمطاعم وبويرتو بانوس في مكان قريب، ما يجعلها قاعدة عملية للإجازات أو الإقامات الطويلة.', nl: 'Nueva Andalucía heeft golf, restaurants en Puerto Banús dichtbij, wat het een praktische uitvalsbasis maakt voor vakanties of langere verblijven.', pl: 'Nueva Andalucía zapewnia bliskość pól golfowych, restauracji i Puerto Banús, co czyni ją praktyczną bazą na wakacje lub dłuższy pobyt.', sv: 'Nueva Andalucía har golf, restauranger och Puerto Banús nära till hands, vilket gör det till en praktisk bas för semester eller längre vistelser.', no: 'Nueva Andalucía har golf, restauranter og Puerto Banús like i nærheten, noe som gjør det til en praktisk base for ferier eller lengre opphold.' },
  { find: 'Mijas and Fuengirola offer good links to Málaga, established coastal life and a wide choice of newer homes.', es: 'Mijas y Fuengirola ofrecen buenas conexiones con Málaga, vida costera consolidada y una amplia oferta de viviendas más nuevas.', fr: 'Mijas et Fuengirola offrent de bonnes liaisons avec Málaga, une vie côtière bien établie et un large choix de logements plus récents.', de: 'Mijas und Fuengirola bieten gute Verbindungen nach Málaga, etabliertes Küstenleben und eine große Auswahl an neueren Wohnungen.', ru: 'Михас и Фуэнхирола предлагают удобное сообщение с Малагой, сложившуюся прибрежную жизнь и широкий выбор новых домов.', ar: 'توفر ميخاس وفوينخيرولا روابط جيدة مع مالقة، وحياة ساحلية راسخة، ومجموعة واسعة من المساكن الأحدث.', nl: 'Mijas en Fuengirola bieden goede verbindingen met Málaga, een gevestigd kustleven en een ruime keuze aan nieuwere woningen.', pl: 'Mijas i Fuengirola oferują dobre połączenia z Málagą, ugruntowane życie nadmorskie i szeroki wybór nowszych domów.', sv: 'Mijas och Fuengirola erbjuder goda förbindelser till Málaga, etablerat kustliv och ett brett urval av nyare bostäder.', no: 'Mijas og Fuengirola tilbyr gode forbindelser til Málaga, et etablert kystliv og et bredt utvalg av nyere boliger.' },
  { find: 'View area guide <span aria-hidden="true">&#8594;</span>', es: 'Ver guía de la zona <span aria-hidden="true">&#8594;</span>', fr: 'Voir le guide du secteur <span aria-hidden="true">&#8594;</span>', de: 'Lageführer ansehen <span aria-hidden="true">&#8594;</span>', ru: 'Смотреть гид по району <span aria-hidden="true">&#8594;</span>', ar: 'عرض دليل المنطقة <span aria-hidden="true">&#8594;</span>', nl: 'Bekijk regiogids <span aria-hidden="true">&#8594;</span>', pl: 'Zobacz przewodnik po regionie <span aria-hidden="true">&#8594;</span>', sv: 'Se områdesguide <span aria-hidden="true">&#8594;</span>', no: 'Se områdeguide <span aria-hidden="true">&#8594;</span>' },
  // Journey section
  { find: '<span class="label reveal">Our Process</span>', es: '<span class="label reveal">Nuestro proceso</span>', fr: '<span class="label reveal">Notre Processus</span>', de: '<span class="label reveal">Unser Ablauf</span>', ru: '<span class="label reveal">Наш процесс</span>', ar: '<span class="label reveal">عمليتنا</span>', nl: '<span class="label reveal">Ons proces</span>', pl: '<span class="label reveal">Nasz proces</span>', sv: '<span class="label reveal">Vår process</span>', no: '<span class="label reveal">Vår prosess</span>' },
  { find: 'The Buyer<br><em>Journey</em>', es: 'El recorrido<br><em>del comprador</em>', fr: "Le Parcours<br><em>de l'Acheteur</em>", de: 'Die Reise des<br><em>Käufers</em>', ru: 'Путь<br><em>покупателя</em>', ar: 'رحلة<br><em>المشتري</em>', nl: 'Het traject van de<br><em>koper</em>', pl: 'Droga<br><em>kupującego</em>', sv: 'Köparens<br><em>resa</em>', no: 'Kjøperens<br><em>reise</em>' },
  { find: 'One clear route from the first conversation to handover, with the right checks and decisions made at each stage.', es: 'Un camino claro desde la primera conversación hasta la entrega de llaves, con las comprobaciones y decisiones adecuadas en cada etapa.', fr: "Un parcours clair depuis le premier échange jusqu'à la livraison, avec les vérifications et décisions adaptées à chaque étape.", de: 'Ein klarer Weg vom ersten Gespräch bis zur Übergabe, mit den richtigen Prüfungen und Entscheidungen in jeder Phase.', ru: 'Понятный путь от первого разговора до передачи ключей, с необходимыми проверками и решениями на каждом этапе.', ar: 'مسار واضح من أول محادثة وحتى التسليم، مع الفحوصات والقرارات الصحيحة في كل مرحلة.', nl: 'Eén duidelijk traject van het eerste gesprek tot de oplevering, met de juiste controles en beslissingen in elke fase.', pl: 'Jedna przejrzysta ścieżka od pierwszej rozmowy aż po odbiór nieruchomości, z odpowiednimi weryfikacjami i decyzjami na każdym etapie.', sv: 'En tydlig väg från det första samtalet till tillträdet, med rätt kontroller och beslut i varje steg.', no: 'Én tydelig vei fra den første samtalen til overtakelse, med de riktige kontrollene og beslutningene på hvert trinn.' },
  { find: '<h3>Consultation</h3>', es: '<h3>Consulta inicial</h3>', fr: '<h3>Premier échange</h3>', de: '<h3>Erstes Gespräch</h3>', ru: '<h3>Консультация</h3>', ar: '<h3>الاستشارة</h3>', nl: '<h3>Eerste gesprek</h3>', pl: '<h3>Konsultacja</h3>', sv: '<h3>Första samtalet</h3>', no: '<h3>Første samtale</h3>' },
  { find: '<p>We start with a straightforward conversation about your plans, budget, timing and how you want to use the home.</p>', es: '<p>Empezamos con una conversación sencilla sobre sus planes, presupuesto, plazos y cómo quiere usar la vivienda.</p>', fr: "<p>Nous commençons par un échange simple sur vos projets, votre budget, votre calendrier et l'usage prévu du logement.</p>", de: '<p>Wir beginnen mit einem unkomplizierten Gespräch über Ihre Pläne, Ihr Budget, den Zeitrahmen und die geplante Nutzung der Immobilie.</p>', ru: '<p>Мы начинаем с простого разговора о ваших планах, бюджете, сроках и том, как вы планируете использовать жильё.</p>', ar: '<p>نبدأ بمحادثة مباشرة حول خططك وميزانيتك والجدول الزمني وكيفية استخدامك للمنزل.</p>', nl: '<p>Wij beginnen met een helder gesprek over uw plannen, budget, timing en hoe u de woning wilt gebruiken.</p>', pl: '<p>Zaczynamy od rzeczowej rozmowy o Państwa planach, budżecie, harmonogramie i sposobie użytkowania nieruchomości.</p>', sv: '<p>Vi börjar med ett rakt samtal om era planer, er budget, tidsramar och hur ni vill använda bostaden.</p>', no: '<p>Vi starter med en enkel samtale om planene dine, budsjett, tidsramme og hvordan du ønsker å bruke boligen.</p>' },
  { find: '>Start a conversation<', es: '>Iniciar una conversación<', fr: '>Démarrer une Conversation<', de: '>Gespräch beginnen<', ru: '>Начать разговор<', ar: '>ابدأ محادثة<', nl: '>Start een gesprek<', pl: '>Rozpocznij rozmowę<', sv: '>Starta ett samtal<', no: '>Start en samtale<' },
  { find: '<h3>Project Matching</h3>', es: '<h3>Selección de proyectos</h3>', fr: '<h3>Sélection de Projets</h3>', de: '<h3>Projektauswahl</h3>', ru: '<h3>Подбор проекта</h3>', ar: '<h3>مطابقة المشروع</h3>', nl: '<h3>Projectselectie</h3>', pl: '<h3>Dopasowanie inwestycji</h3>', sv: '<h3>Projektmatchning</h3>', no: '<h3>Prosjektmatching</h3>' },
  { find: '<p>You receive a focused shortlist that fits, without having to sort through the whole market.</p>', es: '<p>Recibe una lista personalizada y ajustada a sus necesidades, sin tener que revisar todo el mercado.</p>', fr: "<p>Vous recevez une sélection ciblée et adaptée, sans avoir à parcourir tout le marché.</p>", de: '<p>Sie erhalten eine gezielte, passende Auswahl, ohne den gesamten Markt selbst durchsuchen zu müssen.</p>', ru: '<p>Вы получаете точную подборку, соответствующую вашим требованиям, без необходимости изучать весь рынок самостоятельно.</p>', ar: '<p>تحصل على قائمة مختارة ومركزة تناسبك، دون الحاجة لتصفح السوق بالكامل.</p>', nl: '<p>U ontvangt een gerichte, passende selectie zonder zelf de hele markt te hoeven doorzoeken.</p>', pl: '<p>Otrzymują Państwo trafną, dopasowaną listę ofert bez konieczności przeszukiwania całego rynku.</p>', sv: '<p>Ni får en fokuserad urvalslista som passar, utan att behöva gå igenom hela marknaden själva.</p>', no: '<p>Du får en målrettet utvalgsliste som passer, uten å måtte gå gjennom hele markedet selv.</p>' },
  { find: '<h3>Project Review</h3>', es: '<h3>Revisión del proyecto</h3>', fr: '<h3>Analyse du Projet</h3>', de: '<h3>Projektprüfung</h3>', ru: '<h3>Анализ проекта</h3>', ar: '<h3>مراجعة المشروع</h3>', nl: '<h3>Projectbeoordeling</h3>', pl: '<h3>Analiza inwestycji</h3>', sv: '<h3>Projektgranskning</h3>', no: '<h3>Prosjektgjennomgang</h3>' },
  { find: '<p>We review the exact home, orientation, floorplan, materials, payment schedule and developer track record before you decide.</p>', es: '<p>Revisamos la vivienda exacta, orientación, plano, materiales, calendario de pagos y trayectoria de la promotora antes de que decida.</p>', fr: "<p>Nous examinons le logement précis, son orientation, son plan, ses matériaux, l'échéancier de paiement et le parcours du promoteur avant votre décision.</p>", de: '<p>Wir prüfen die genaue Wohneinheit, Ausrichtung, den Grundriss, die Materialien, den Zahlungsplan und die Erfolgsbilanz des Bauträgers, bevor Sie sich entscheiden.</p>', ru: '<p>Мы анализируем конкретный объект, ориентацию, планировку, материалы, график платежей и репутацию застройщика до того, как вы примете решение.</p>', ar: '<p>نراجع المسكن بالتحديد والاتجاه والتصميم والمواد وجدول الدفع وسجل المطور قبل أن تقرر.</p>', nl: '<p>Wij beoordelen de exacte woning, oriëntatie, plattegrond, materialen, betalingsschema en de reputatie van de ontwikkelaar voordat u beslist.</p>', pl: '<p>Przed podjęciem decyzji analizujemy konkretny lokal, orientację, rzut, materiały, harmonogram płatności i historię dewelopera.</p>', sv: '<p>Vi granskar den exakta bostaden, orienteringen, planlösningen, materialen, betalningsschemat och exploatörens meritlista innan ni bestämmer er.</p>', no: '<p>Vi gjennomgår den konkrete boligen, orienteringen, planløsningen, materialene, betalingsplanen og utbyggers merittliste før du bestemmer deg.</p>' },
  { find: '<h3>Reservation &amp; Legal</h3>', es: '<h3>Reserva y aspectos legales</h3>', fr: '<h3>Réservation et aspects juridiques</h3>', de: '<h3>Reservierung & Rechtliches</h3>', ru: '<h3>Резервирование и юридическое сопровождение</h3>', ar: '<h3>الحجز والإجراءات القانونية</h3>', nl: '<h3>Reservering & juridische zaken</h3>', pl: '<h3>Rezerwacja i kwestie prawne</h3>', sv: '<h3>Bokning och juridik</h3>', no: '<h3>Reservasjon & juridisk bistand</h3>' },
  { find: '<p>When you are ready, we guide the reservation and work alongside your lawyer through the checks.</p>', es: '<p>Cuando esté listo, le acompañamos en la reserva y trabajamos junto a su abogado durante las comprobaciones.</p>', fr: "<p>Lorsque vous êtes prêt, nous vous accompagnons dans la réservation et travaillons avec votre avocat tout au long des vérifications.</p>", de: '<p>Sobald Sie bereit sind, begleiten wir die Reservierung und arbeiten gemeinsam mit Ihrem Anwalt die Prüfungen durch.</p>', ru: '<p>Когда вы будете готовы, мы сопровождаем резервирование и работаем вместе с вашим юристом на всех этапах проверки.</p>', ar: '<p>عندما تكون جاهزًا، نرشدك خلال عملية الحجز ونعمل مع محاميك خلال إجراءات الفحص.</p>', nl: '<p>Wanneer u er klaar voor bent, begeleiden wij de reservering en werken wij samen met uw advocaat tijdens de controles.</p>', pl: '<p>Gdy będą Państwo gotowi, przeprowadzimy Państwa przez proces rezerwacji i będziemy współpracować z Państwa prawnikiem podczas weryfikacji.</p>', sv: '<p>När ni är redo guidar vi er genom bokningen och samarbetar med er jurist genom alla kontroller.</p>', no: '<p>Når du er klar, veileder vi deg gjennom reservasjonen og samarbeider med advokaten din gjennom kontrollene.</p>' },
  { find: '<h3>Completion &amp; After-Sale</h3>', es: '<h3>Entrega y posventa</h3>', fr: '<h3>Livraison et service après-vente</h3>', de: '<h3>Übergabe & Nachbetreuung</h3>', ru: '<h3>Завершение сделки и послепродажное сопровождение</h3>', ar: '<h3>التسليم وخدمة ما بعد البيع</h3>', nl: '<h3>Oplevering & nazorg</h3>', pl: '<h3>Odbiór i obsługa posprzedażowa</h3>', sv: '<h3>Tillträde och eftermarknad</h3>', no: '<h3>Overtakelse & ettersalgsservice</h3>' },
  { find: '<p>We stay involved through inspection and handover, and connect you with trusted local support after completion.</p>', es: '<p>Seguimos presentes durante la inspección y la entrega, y le ponemos en contacto con apoyo local de confianza tras la compra.</p>', fr: "<p>Nous restons impliqués lors de l'inspection et de la livraison, et vous mettons en relation avec des partenaires locaux de confiance après l'achat.</p>", de: '<p>Wir begleiten Sie bei Abnahme und Übergabe und verbinden Sie nach der Fertigstellung mit vertrauenswürdiger lokaler Unterstützung.</p>', ru: '<p>Мы остаёмся рядом на этапе осмотра и передачи ключей и знакомим вас с надёжными местными партнёрами после завершения сделки.</p>', ar: '<p>نبقى معك خلال المعاينة والتسليم، ونوصلك بدعم محلي موثوق بعد إتمام الشراء.</p>', nl: '<p>Wij blijven betrokken tijdens de inspectie en oplevering en brengen u in contact met betrouwbare lokale ondersteuning na afronding.</p>', pl: '<p>Towarzyszymy Państwu podczas inspekcji i odbioru, a po finalizacji zakupu łączymy Państwa ze sprawdzonym lokalnym wsparciem.</p>', sv: '<p>Vi finns kvar genom besiktning och tillträde, och kopplar ihop er med pålitligt lokalt stöd efter avslutad affär.</p>', no: '<p>Vi følger deg gjennom befaring og overtakelse, og setter deg i kontakt med pålitelig lokal støtte etter fullføring.</p>' },
  // About section
  { find: '<span class="label reveal">About the Firm</span>', es: '<span class="label reveal">Sobre la firma</span>', fr: "<span class=\"label reveal\">À Propos de l'Agence</span>", de: '<span class="label reveal">Über das Unternehmen</span>', ru: '<span class="label reveal">О компании</span>', ar: '<span class="label reveal">عن الشركة</span>', nl: '<span class="label reveal">Over het bedrijf</span>', pl: '<span class="label reveal">O firmie</span>', sv: '<span class="label reveal">Om företaget</span>', no: '<span class="label reveal">Om selskapet</span>' },
  { find: 'We Know<br><em>New Developments</em>', es: 'Conocemos<br><em>la obra nueva</em>', fr: 'Nous connaissons<br><em>les programmes neufs</em>', de: 'Wir kennen uns mit Neubauprojekten<br><em>aus</em>', ru: 'Мы знаем<br><em>новостройки</em>', ar: 'نحن نعرف<br><em>المشاريع الجديدة</em>', nl: 'Wij kennen<br><em>nieuwbouwprojecten</em>', pl: 'Znamy się na<br><em>nowych inwestycjach</em>', sv: 'Vi kan<br><em>nybyggda bostäder</em>', no: 'Vi kan<br><em>nybygg</em>' },
  { find: 'Nueva Living was created for people who want straightforward help when buying a new home on the Costa del Sol.', es: 'Nueva Living nació para quienes buscan ayuda clara y directa al comprar una vivienda nueva en la Costa del Sol.', fr: "Nueva Living a été créée pour les personnes qui souhaitent un accompagnement simple et direct lors de l'achat d'un bien neuf sur la Costa del Sol.", de: 'Nueva Living wurde für Menschen gegründet, die beim Kauf einer neuen Immobilie an der Costa del Sol unkomplizierte Unterstützung wünschen.', ru: 'Nueva Living создана для тех, кто хочет получить понятную и прямую помощь при покупке новой недвижимости на Коста-дель-Соль.', ar: 'تأسست Nueva Living لخدمة من يبحثون عن مساعدة واضحة ومباشرة عند شراء منزل جديد في كوستا ديل سول.', nl: 'Nueva Living is opgericht voor mensen die duidelijke hulp willen bij de aankoop van een nieuwbouwwoning aan de Costa del Sol.', pl: 'Nueva Living powstała z myślą o osobach, które chcą rzetelnej pomocy przy zakupie nowego domu na Costa del Sol.', sv: 'Nueva Living skapades för er som vill ha rakt och enkelt stöd när ni köper en nybyggd bostad på Costa del Sol.', no: 'Nueva Living ble skapt for de som ønsker rett frem hjelp ved kjøp av nybygg på Costa del Sol.' },
  { find: 'Because new developments are all we do, we know the projects, the developers and the questions worth asking.', es: 'Como solo nos dedicamos a la obra nueva, conocemos los proyectos, las promotoras y las preguntas que merece la pena hacer.', fr: "Comme nous ne travaillons que sur des programmes neufs, nous connaissons les projets, les promoteurs et les questions à poser.", de: 'Da wir uns ausschließlich auf Neubauprojekte konzentrieren, kennen wir die Projekte, die Bauträger und die Fragen, die es zu stellen gilt.', ru: 'Поскольку мы занимаемся исключительно новостройками, мы знаем проекты, застройщиков и вопросы, которые действительно важно задать.', ar: 'بما أننا نتخصص حصريًا في المشاريع الجديدة، فإننا نعرف المشاريع والمطورين والأسئلة الجديرة بالطرح.', nl: 'Omdat wij ons uitsluitend richten op nieuwbouw, kennen wij de projecten, de ontwikkelaars en de vragen die het stellen waard zijn.', pl: 'Ponieważ zajmujemy się wyłącznie nowymi inwestycjami, znamy projekty, deweloperów i pytania, które warto zadać.', sv: 'Eftersom vi enbart arbetar med nybyggda bostäder känner vi till projekten, exploatörerna och de frågor som är värda att ställa.', no: 'Fordi vi kun jobber med nybygg, kjenner vi prosjektene, utbyggerne og spørsmålene som er verdt å stille.' },
  { find: '>About Nueva Living<', es: '>Sobre Nueva Living<', fr: '>À propos de Nueva Living<', de: '>Über Nueva Living<', ru: '>О Nueva Living<', ar: '>عن Nueva Living<', nl: '>Over Nueva Living<', pl: '>O Nueva Living<', sv: '>Om Nueva Living<', no: '>Om Nueva Living<' },
  // Referral band
  { find: '<span class="label reveal">Know Someone Looking?</span>', es: '<span class="label reveal">¿Conoce a alguien interesado?</span>', fr: "<span class=\"label reveal\">Vous Connaissez Quelqu'un qui Cherche ?</span>", de: '<span class="label reveal">Kennen Sie jemanden auf der Suche?</span>', ru: '<span class="label reveal">Знаете кого-то в поиске?</span>', ar: '<span class="label reveal">هل تعرف شخصًا يبحث عن عقار؟</span>', nl: '<span class="label reveal">Kent u iemand die zoekt?</span>', pl: '<span class="label reveal">Znają Państwo kogoś, kto szuka domu?</span>', sv: '<span class="label reveal">Känner ni någon som letar?</span>', no: '<span class="label reveal">Kjenner du noen som leter etter bolig?</span>' },
  { find: 'Introduce someone,<br><em>get rewarded</em>', es: 'Preséntenos a alguien,<br><em>reciba una recompensa</em>', fr: "Recommandez quelqu'un,<br><em>soyez récompensé</em>", de: 'Empfehlen Sie jemanden,<br><em>werden Sie belohnt</em>', ru: 'Порекомендуйте нас,<br><em>получите вознаграждение</em>', ar: 'قدّم شخصًا،<br><em>واحصل على مكافأة</em>', nl: 'Introduceer iemand,<br><em>word beloond</em>', pl: 'Poleć kogoś,<br><em>otrzymaj nagrodę</em>', sv: 'Introducera någon,<br><em>bli belönad</em>', no: 'Introduser noen,<br><em>bli belønnet</em>' },
  { find: 'If someone in your life is thinking about a home on the Costa del Sol, our Referral &amp; Ambassador Program lets you introduce them and receive a share of our commission when their purchase completes.', es: 'Si alguien de su entorno está pensando en comprar una vivienda en la Costa del Sol, nuestro programa de referidos y embajadores le permite presentárnoslo y recibir una parte de nuestra comisión cuando complete la compra.', fr: "Si une personne de votre entourage envisage l'achat d'un bien sur la Costa del Sol, notre Programme de Parrainage et d'Ambassadeurs vous permet de la présenter et de recevoir une partie de notre commission lorsque son achat est finalisé.", de: 'Wenn jemand in Ihrem Umfeld über eine Immobilie an der Costa del Sol nachdenkt, können Sie ihn über unser Empfehlungs- und Botschafterprogramm vorstellen und einen Anteil unserer Provision erhalten, sobald der Kauf abgeschlossen ist.', ru: 'Если кто-то из ваших знакомых задумывается о покупке жилья на Коста-дель-Соль, наша реферальная и амбассадорская программа позволяет вам представить его нам и получить часть нашей комиссии после завершения сделки.', ar: 'إذا كان أحد معارفك يفكر في شراء منزل في كوستا ديل سول، يتيح لك برنامج الإحالة والسفراء الخاص بنا تقديمه لنا والحصول على نسبة من عمولتنا عند إتمام عملية الشراء.', nl: 'Als iemand in uw omgeving overweegt een woning te kopen aan de Costa del Sol, kunt u die persoon via ons Aanbevelingsprogramma aan ons voorstellen en een deel van onze commissie ontvangen zodra de aankoop is afgerond.', pl: 'Jeśli ktoś z Państwa otoczenia rozważa zakup nieruchomości na Costa del Sol, nasz Program Poleceń i Ambasadorów pozwala Państwu przedstawić im tę osobę i otrzymać część naszej prowizji po sfinalizowaniu zakupu.', sv: 'Om någon i er närhet funderar på en bostad på Costa del Sol låter vårt Referral- och Ambassadörsprogram er introducera dem och få en andel av vår provision när köpet slutförs.', no: 'Hvis noen du kjenner vurderer en bolig på Costa del Sol, lar vårt Henvisnings- og Ambassadørprogram deg introdusere dem og motta en andel av provisjonen vår når kjøpet fullføres.' },
  { find: '>Introduce Someone<', es: '>Presentar a alguien<', fr: '>Recommander une Personne<', de: '>Jemanden empfehlen<', ru: '>Порекомендовать<', ar: '>قدّم شخصًا<', nl: '>Introduceer iemand<', pl: '>Poleć kogoś<', sv: '>Introducera någon<', no: '>Tips noen<' },
  // Contact / shortlist form
  { find: 'Tell Us What You Need</span>', es: 'Cuéntenos qué necesita</span>', fr: 'Dites-nous ce dont vous avez besoin</span>', de: 'Sagen Sie uns, was Sie suchen</span>', ru: 'Расскажите, что вам нужно</span>', ar: 'أخبرنا بما تحتاجه</span>', nl: 'Vertel ons wat u zoekt</span>', pl: 'Prosimy napisać, czego Państwo potrzebują</span>', sv: 'Berätta vad ni behöver</span>', no: 'Fortell oss hva du trenger</span>' },
  { find: 'Get a Personal<br><em>Project Shortlist</em>', es: 'Solicite su lista<br><em>personalizada de proyectos</em>', fr: 'Recevez une sélection<br><em>de projets personnalisée</em>', de: 'Erhalten Sie eine persönliche<br><em>Projektauswahl</em>', ru: 'Получите персональную<br><em>подборку проектов</em>', ar: 'احصل على قائمة<br><em>مشاريع مختارة شخصية</em>', nl: 'Ontvang een persoonlijke<br><em>projectselectie</em>', pl: 'Otrzymaj osobistą<br><em>listę inwestycji</em>', sv: 'Få ett personligt<br><em>urval av projekt</em>', no: 'Få et personlig<br><em>utvalg av prosjekter</em>' },
  { find: 'Leave your contact details and tell us what you are looking for. Add more preferences if you already have a clear idea.', es: 'Déjenos sus datos de contacto y cuéntenos qué busca. Añada más preferencias si ya tiene una idea clara.', fr: "Laissez-nous vos coordonnées et indiquez-nous ce que vous recherchez. Ajoutez davantage de préférences si vous avez déjà une idée précise.", de: 'Hinterlassen Sie Ihre Kontaktdaten und teilen Sie uns mit, wonach Sie suchen. Fügen Sie weitere Präferenzen hinzu, wenn Sie bereits eine klare Vorstellung haben.', ru: 'Оставьте свои контактные данные и расскажите, что вы ищете. Добавьте дополнительные предпочтения, если у вас уже есть чёткое представление.', ar: 'اترك بيانات التواصل الخاصة بك وأخبرنا بما تبحث عنه. أضف مزيدًا من التفضيلات إذا كانت لديك فكرة واضحة بالفعل.', nl: 'Laat uw contactgegevens achter en vertel ons wat u zoekt. Voeg meer voorkeuren toe als u al een duidelijk beeld heeft.', pl: 'Prosimy zostawić dane kontaktowe i napisać, czego Państwo szukają. Prosimy dodać więcej preferencji, jeśli mają Państwo już sprecyzowane oczekiwania.', sv: 'Lämna era kontaktuppgifter och berätta vad ni letar efter. Lägg till fler önskemål om ni redan har en tydlig bild.', no: 'Legg igjen kontaktinformasjonen din og fortell oss hva du ser etter. Legg til flere preferanser hvis du allerede har et klart bilde.' },
  { find: '<label for="f-first-name">First Name</label>', es: '<label for="f-first-name">Nombre</label>', fr: '<label for="f-first-name">Prénom</label>', de: '<label for="f-first-name">Vorname</label>', ru: '<label for="f-first-name">Имя</label>', ar: '<label for="f-first-name">الاسم الأول</label>', nl: '<label for="f-first-name">Voornaam</label>', pl: '<label for="f-first-name">Imię</label>', sv: '<label for="f-first-name">Förnamn</label>', no: '<label for="f-first-name">Fornavn</label>' },
  { find: '<label for="f-last-name">Last Name</label>', es: '<label for="f-last-name">Apellidos</label>', fr: '<label for="f-last-name">Nom</label>', de: '<label for="f-last-name">Nachname</label>', ru: '<label for="f-last-name">Фамилия</label>', ar: '<label for="f-last-name">اسم العائلة</label>', nl: '<label for="f-last-name">Achternaam</label>', pl: '<label for="f-last-name">Nazwisko</label>', sv: '<label for="f-last-name">Efternamn</label>', no: '<label for="f-last-name">Etternavn</label>' },
  { find: '<label for="f-email">Email Address</label>', es: '<label for="f-email">Correo electrónico</label>', fr: '<label for="f-email">Adresse E-mail</label>', de: '<label for="f-email">E-Mail-Adresse</label>', ru: '<label for="f-email">Электронная почта</label>', ar: '<label for="f-email">البريد الإلكتروني</label>', nl: '<label for="f-email">E-mailadres</label>', pl: '<label for="f-email">Adres e-mail</label>', sv: '<label for="f-email">E-postadress</label>', no: '<label for="f-email">E-postadresse</label>' },
  { find: '<label for="f-phone">Phone Number</label>', es: '<label for="f-phone">Teléfono</label>', fr: '<label for="f-phone">Numéro de Téléphone</label>', de: '<label for="f-phone">Telefonnummer</label>', ru: '<label for="f-phone">Номер телефона</label>', ar: '<label for="f-phone">رقم الهاتف</label>', nl: '<label for="f-phone">Telefoonnummer</label>', pl: '<label for="f-phone">Numer telefonu</label>', sv: '<label for="f-phone">Telefonnummer</label>', no: '<label for="f-phone">Telefonnummer</label>' },
  { find: '<span>Add More Details</span>', es: '<span>Añadir más detalles</span>', fr: '<span>Ajouter plus de détails</span>', de: '<span>Weitere Details hinzufügen</span>', ru: '<span>Добавить подробности</span>', ar: '<span>إضافة مزيد من التفاصيل</span>', nl: '<span>Meer details toevoegen</span>', pl: '<span>Dodaj więcej szczegółów</span>', sv: '<span>Lägg till fler detaljer</span>', no: '<span>Legg til flere detaljer</span>' },
  { find: '<small>Optional - helps us refine your shortlist</small>', es: '<small>Opcional - nos ayuda a afinar su selección</small>', fr: '<small>Facultatif - nous aide à affiner votre sélection</small>', de: '<small>Optional - hilft uns, Ihre Auswahl zu verfeinern</small>', ru: '<small>Необязательно — поможет нам уточнить вашу подборку</small>', ar: '<small>اختياري - يساعدنا على تحسين قائمتك المختارة</small>', nl: '<small>Optioneel - helpt ons uw selectie te verfijnen</small>', pl: '<small>Opcjonalne - pomaga nam dopracować Państwa listę</small>', sv: '<small>Valfritt - hjälper oss att förfina er urvalslista</small>', no: '<small>Valgfritt - hjelper oss å avgrense utvalgslisten din</small>' },
  { find: '<label for="f-area">Preferred Area</label>', es: '<label for="f-area">Zona preferida</label>', fr: '<label for="f-area">Secteur Préféré</label>', de: '<label for="f-area">Bevorzugte Lage</label>', ru: '<label for="f-area">Предпочитаемый район</label>', ar: '<label for="f-area">المنطقة المفضلة</label>', nl: '<label for="f-area">Voorkeursregio</label>', pl: '<label for="f-area">Preferowana lokalizacja</label>', sv: '<label for="f-area">Önskat område</label>', no: '<label for="f-area">Foretrukket område</label>' },
  { find: '<option value="">Select area…</option>', es: '<option value="">Seleccione una zona…</option>', fr: '<option value="">Sélectionnez un secteur…</option>', de: '<option value="">Lage auswählen…</option>', ru: '<option value="">Выберите район…</option>', ar: '<option value="">اختر منطقة…</option>', nl: '<option value="">Selecteer een regio…</option>', pl: '<option value="">Wybierz lokalizację…</option>', sv: '<option value="">Välj område…</option>', no: '<option value="">Velg område…</option>' },
  { find: '<option>Open to all areas</option>', es: '<option>Abierto a cualquier zona</option>', fr: '<option>Ouvert à tous les secteurs</option>', de: '<option>Alle Lagen in Betracht ziehen</option>', ru: '<option>Рассмотрю любой район</option>', ar: '<option>مفتوح لجميع المناطق</option>', nl: "<option>Open voor alle regio's</option>", pl: '<option>Otwarte na wszystkie lokalizacje</option>', sv: '<option>Öppen för alla områden</option>', no: '<option>Åpen for alle områder</option>' },
  { find: '<label for="f-property-type">Property Type Interest</label>', es: '<label for="f-property-type">Tipo de vivienda de interés</label>', fr: '<label for="f-property-type">Type de bien recherché</label>', de: '<label for="f-property-type">Gewünschter Immobilientyp</label>', ru: '<label for="f-property-type">Тип недвижимости</label>', ar: '<label for="f-property-type">نوع العقار المطلوب</label>', nl: '<label for="f-property-type">Type woning</label>', pl: '<label for="f-property-type">Preferowany typ nieruchomości</label>', sv: '<label for="f-property-type">Önskad bostadstyp</label>', no: '<label for="f-property-type">Ønsket boligtype</label>' },
  { find: '<option value="">Select type…</option>', es: '<option value="">Seleccione un tipo…</option>', fr: '<option value="">Sélectionnez un type…</option>', de: '<option value="">Typ auswählen…</option>', ru: '<option value="">Выберите тип…</option>', ar: '<option value="">اختر النوع…</option>', nl: '<option value="">Selecteer een type…</option>', pl: '<option value="">Wybierz typ…</option>', sv: '<option value="">Välj typ…</option>', no: '<option value="">Velg type…</option>' },
  { find: '<option>Apartments</option>', es: '<option>Apartamentos</option>', fr: '<option>Appartements</option>', de: '<option>Wohnungen</option>', ru: '<option>Апартаменты</option>', ar: '<option>شقق</option>', nl: '<option>Appartementen</option>', pl: '<option>Apartamenty</option>', sv: '<option>Lägenheter</option>', no: '<option>Leiligheter</option>' },
  { find: '<option>Penthouses</option>', es: '<option>Áticos</option>', fr: '<option>Penthouses</option>', de: '<option>Penthäuser</option>', ru: '<option>Пентхаусы</option>', ar: '<option>بنتهاوس</option>', nl: '<option>Penthouses</option>', pl: "<option>Penthouse'y</option>", sv: '<option>Takvåningar</option>', no: '<option>Toppleiligheter</option>' },
  { find: '<option>Villas</option>', es: '<option>Villas</option>', fr: '<option>Villas</option>', de: '<option>Villen</option>', ru: '<option>Виллы</option>', ar: '<option>فلل</option>', nl: "<option>Villa's</option>", pl: '<option>Wille</option>', sv: '<option>Villor</option>', no: '<option>Villaer</option>' },
  { find: '<option>Townhouses</option>', es: '<option>Casas adosadas</option>', fr: '<option>Maisons de Ville</option>', de: '<option>Reihenhäuser</option>', ru: '<option>Таунхаусы</option>', ar: '<option>تاون هاوس</option>', nl: '<option>Herenhuizen</option>', pl: '<option>Domy szeregowe</option>', sv: '<option>Radhus</option>', no: '<option>Rekkehus</option>' },
  { find: '<option>Mixed / Open</option>', es: '<option>Mixto / abierto</option>', fr: '<option>Mixte / Ouvert</option>', de: '<option>Gemischt / Offen</option>', ru: '<option>Смешанный / не определился</option>', ar: '<option>مختلط / مفتوح</option>', nl: '<option>Gemengd / open</option>', pl: '<option>Mieszane / otwarte</option>', sv: '<option>Blandat / öppet</option>', no: '<option>Blandet / åpent</option>' },
  { find: '<label for="f-budget">Budget Range</label>', es: '<label for="f-budget">Rango de presupuesto</label>', fr: '<label for="f-budget">Fourchette Budgétaire</label>', de: '<label for="f-budget">Budgetrahmen</label>', ru: '<label for="f-budget">Диапазон бюджета</label>', ar: '<label for="f-budget">النطاق السعري</label>', nl: '<label for="f-budget">Budget</label>', pl: '<label for="f-budget">Zakres budżetu</label>', sv: '<label for="f-budget">Budgetintervall</label>', no: '<label for="f-budget">Budsjettramme</label>' },
  { find: '<option value="">Select budget…</option>', es: '<option value="">Seleccione un presupuesto…</option>', fr: '<option value="">Sélectionnez un budget…</option>', de: '<option value="">Budget auswählen…</option>', ru: '<option value="">Выберите бюджет…</option>', ar: '<option value="">اختر الميزانية…</option>', nl: '<option value="">Selecteer een budget…</option>', pl: '<option value="">Wybierz budżet…</option>', sv: '<option value="">Välj budget…</option>', no: '<option value="">Velg budsjett…</option>' },
  { find: '<label for="f-purpose">Purchase Purpose</label>', es: '<label for="f-purpose">Motivo de la compra</label>', fr: "<label for=\"f-purpose\">Objectif de l'Achat</label>", de: '<label for="f-purpose">Zweck des Kaufs</label>', ru: '<label for="f-purpose">Цель покупки</label>', ar: '<label for="f-purpose">الغرض من الشراء</label>', nl: '<label for="f-purpose">Doel van de aankoop</label>', pl: '<label for="f-purpose">Cel zakupu</label>', sv: '<label for="f-purpose">Syfte med köpet</label>', no: '<label for="f-purpose">Formål med kjøpet</label>' },
  { find: '<option value="">Select purpose…</option>', es: '<option value="">Seleccione un motivo…</option>', fr: '<option value="">Sélectionnez un objectif…</option>', de: '<option value="">Zweck auswählen…</option>', ru: '<option value="">Выберите цель…</option>', ar: '<option value="">اختر الغرض…</option>', nl: '<option value="">Selecteer een doel…</option>', pl: '<option value="">Wybierz cel…</option>', sv: '<option value="">Välj syfte…</option>', no: '<option value="">Velg formål…</option>' },
  { find: '<option>Primary Residence</option>', es: '<option>Vivienda habitual</option>', fr: '<option>Résidence Principale</option>', de: '<option>Hauptwohnsitz</option>', ru: '<option>Основное жильё</option>', ar: '<option>مسكن رئيسي</option>', nl: '<option>Hoofdverblijf</option>', pl: '<option>Nieruchomość główna</option>', sv: '<option>Permanentbostad</option>', no: '<option>Fast bolig</option>' },
  { find: '<option>Holiday Home</option>', es: '<option>Vivienda vacacional</option>', fr: '<option>Résidence Secondaire</option>', de: '<option>Ferienimmobilie</option>', ru: '<option>Дом для отдыха</option>', ar: '<option>منزل عطلات</option>', nl: '<option>Vakantiewoning</option>', pl: '<option>Dom wakacyjny</option>', sv: '<option>Fritidshus</option>', no: '<option>Feriebolig</option>' },
  { find: '<option>Investment / Rental</option>', es: '<option>Inversión / alquiler</option>', fr: '<option>Investissement / Location</option>', de: '<option>Kapitalanlage / Vermietung</option>', ru: '<option>Инвестиции / аренда</option>', ar: '<option>استثمار / تأجير</option>', nl: '<option>Investering / verhuur</option>', pl: '<option>Inwestycja / wynajem</option>', sv: '<option>Investering / uthyrning</option>', no: '<option>Investering / utleie</option>' },
  { find: '<option>Combination</option>', es: '<option>Combinación</option>', fr: '<option>Combinaison</option>', de: '<option>Kombination</option>', ru: '<option>Комбинация</option>', ar: '<option>مزيج من الأغراض</option>', nl: '<option>Combinatie</option>', pl: '<option>Kombinacja</option>', sv: '<option>Kombination</option>', no: '<option>Kombinasjon</option>' },
  { find: '<label for="f-msg">Message (optional)</label>', es: '<label for="f-msg">Mensaje (opcional)</label>', fr: '<label for="f-msg">Message (facultatif)</label>', de: '<label for="f-msg">Nachricht (optional)</label>', ru: '<label for="f-msg">Сообщение (необязательно)</label>', ar: '<label for="f-msg">رسالة (اختياري)</label>', nl: '<label for="f-msg">Bericht (optioneel)</label>', pl: '<label for="f-msg">Wiadomość (opcjonalnie)</label>', sv: '<label for="f-msg">Meddelande (valfritt)</label>', no: '<label for="f-msg">Melding (valgfritt)</label>' },
  { find: '<option value="marbella">Marbella</option>', es: '<option value="marbella">Marbella</option>', fr: '<option value="marbella">Marbella</option>', de: '<option value="marbella">Marbella</option>', ru: '<option value="marbella">Марбелья</option>', ar: '<option value="marbella">ماربيا</option>', nl: '<option value="marbella">Marbella</option>', pl: '<option value="marbella">Marbella</option>', sv: '<option value="marbella">Marbella</option>', no: '<option value="marbella">Marbella</option>' },
  { find: '<option value="estepona">Estepona</option>', es: '<option value="estepona">Estepona</option>', fr: '<option value="estepona">Estepona</option>', de: '<option value="estepona">Estepona</option>', ru: '<option value="estepona">Эстепона</option>', ar: '<option value="estepona">إستيبونا</option>', nl: '<option value="estepona">Estepona</option>', pl: '<option value="estepona">Estepona</option>', sv: '<option value="estepona">Estepona</option>', no: '<option value="estepona">Estepona</option>' },
  { find: '<option value="casares">Casares</option>', es: '<option value="casares">Casares</option>', fr: '<option value="casares">Casares</option>', de: '<option value="casares">Casares</option>', ru: '<option value="casares">Касарес</option>', ar: '<option value="casares">كاساريس</option>', nl: '<option value="casares">Casares</option>', pl: '<option value="casares">Casares</option>', sv: '<option value="casares">Casares</option>', no: '<option value="casares">Casares</option>' },
  { find: '<option value="benahavis">Benahavís</option>', es: '<option value="benahavis">Benahavís</option>', fr: '<option value="benahavis">Benahavís</option>', de: '<option value="benahavis">Benahavís</option>', ru: '<option value="benahavis">Бенаавис</option>', ar: '<option value="benahavis">بيناهافيس</option>', nl: '<option value="benahavis">Benahavís</option>', pl: '<option value="benahavis">Benahavís</option>', sv: '<option value="benahavis">Benahavís</option>', no: '<option value="benahavis">Benahavís</option>' },
  { find: '<option value="nueva-andalucia">Nueva Andalucía</option>', es: '<option value="nueva-andalucia">Nueva Andalucía</option>', fr: '<option value="nueva-andalucia">Nueva Andalucía</option>', de: '<option value="nueva-andalucia">Nueva Andalucía</option>', ru: '<option value="nueva-andalucia">Нуэва-Андалусия</option>', ar: '<option value="nueva-andalucia">نويفا أندلوثيا</option>', nl: '<option value="nueva-andalucia">Nueva Andalucía</option>', pl: '<option value="nueva-andalucia">Nueva Andalucía</option>', sv: '<option value="nueva-andalucia">Nueva Andalucía</option>', no: '<option value="nueva-andalucia">Nueva Andalucía</option>' },
  { find: '<option value="san-pedro-alcantara">San Pedro de Alcántara</option>', es: '<option value="san-pedro-alcantara">San Pedro de Alcántara</option>', fr: '<option value="san-pedro-alcantara">San Pedro de Alcántara</option>', de: '<option value="san-pedro-alcantara">San Pedro de Alcántara</option>', ru: '<option value="san-pedro-alcantara">Сан-Педро-де-Алькантара</option>', ar: '<option value="san-pedro-alcantara">سان بيدرو دي ألكانتارا</option>', nl: '<option value="san-pedro-alcantara">San Pedro de Alcántara</option>', pl: '<option value="san-pedro-alcantara">San Pedro de Alcántara</option>', sv: '<option value="san-pedro-alcantara">San Pedro de Alcántara</option>', no: '<option value="san-pedro-alcantara">San Pedro de Alcántara</option>' },
  { find: 'placeholder="+34 or international"', es: 'placeholder="+34 o internacional"', fr: 'placeholder="+34 ou international"', de: 'placeholder="+34 oder international"', ru: 'placeholder="+34 или международный"', ar: 'placeholder="+34 أو رقم دولي"', nl: 'placeholder="+34 of internationaal"', pl: 'placeholder="+34 lub numer międzynarodowy"', sv: 'placeholder="+34 eller internationellt"', no: 'placeholder="+34 eller internasjonalt"' },
  { find: 'placeholder="Tell us about your requirements…"', es: 'placeholder="Cuéntenos qué necesita…"', fr: 'placeholder="Parlez-nous de vos critères…"', de: 'placeholder="Erzählen Sie uns von Ihren Anforderungen…"', ru: 'placeholder="Расскажите нам о ваших требованиях…"', ar: 'placeholder="أخبرنا عن متطلباتك…"', nl: 'placeholder="Vertel ons over uw wensen…"', pl: 'placeholder="Opowiedz nam o swoich wymaganiach…"', sv: 'placeholder="Berätta om era önskemål…"', no: 'placeholder="Fortell oss om dine ønsker…"' },
  { find: '<span>I agree to be contacted and for my data to be stored.</span>', es: '<span>Acepto ser contactado/a y que mis datos sean almacenados.</span>', fr: "<span>J'accepte d'être contacté(e) et que mes données soient conservées.</span>", de: '<span>Ich stimme zu, kontaktiert zu werden, und dass meine Daten gespeichert werden.</span>', ru: '<span>Я согласен(на) на обработку моих данных и на то, чтобы со мной связались.</span>', ar: '<span>أوافق على التواصل معي وعلى تخزين بياناتي.</span>', nl: '<span>Ik ga akkoord om benaderd te worden en dat mijn gegevens worden opgeslagen.</span>', pl: '<span>Wyrażam zgodę na kontakt oraz przechowywanie moich danych.</span>', sv: '<span>Jag godkänner att bli kontaktad och att mina uppgifter sparas.</span>', no: '<span>Jeg godtar å bli kontaktet og at opplysningene mine lagres.</span>' },
  { find: '<span>I would also like to receive occasional project updates from Nueva Living.</span>', es: '<span>También me gustaría recibir novedades ocasionales de proyectos por parte de Nueva Living.</span>', fr: '<span>Je souhaite également recevoir occasionnellement des actualités de projets de la part de Nueva Living.</span>', de: '<span>Ich möchte außerdem gelegentlich Projekt-Updates von Nueva Living erhalten.</span>', ru: '<span>Я также хотел(а) бы периодически получать новости о проектах от Nueva Living.</span>', ar: '<span>أرغب أيضًا في تلقي تحديثات دورية عن المشاريع من Nueva Living.</span>', nl: '<span>Ik ontvang ook graag af en toe projectupdates van Nueva Living.</span>', pl: '<span>Chciałbym/Chciałabym również otrzymywać okazjonalne aktualizacje projektów od Nueva Living.</span>', sv: '<span>Jag vill också få enstaka projektuppdateringar från Nueva Living.</span>', no: '<span>Jeg ønsker også å motta sporadiske prosjektoppdateringer fra Nueva Living.</span>' },
  { find: '>Send My Request<', es: '>Enviar mi solicitud<', fr: '>Envoyer ma demande<', de: '>Meine Anfrage senden<', ru: '>Отправить запрос<', ar: '>إرسال طلبي<', nl: '>Verstuur mijn aanvraag<', pl: '>Wyślij moje zapytanie<', sv: '>Skicka min förfrågan<', no: '>Send inn forespørselen min<' },
  { find: '<span class="form-note">We review every enquiry personally.</span>', es: '<span class="form-note">Revisamos cada consulta de forma personal.</span>', fr: '<span class="form-note">Nous examinons chaque demande personnellement.</span>', de: '<span class="form-note">Wir prüfen jede Anfrage persönlich.</span>', ru: '<span class="form-note">Мы рассматриваем каждый запрос лично.</span>', ar: '<span class="form-note">نراجع كل استفسار شخصيًا.</span>', nl: '<span class="form-note">Wij behandelen elke aanvraag persoonlijk.</span>', pl: '<span class="form-note">Każde zapytanie rozpatrujemy osobiście.</span>', sv: '<span class="form-note">Vi granskar varje förfrågan personligen.</span>', no: '<span class="form-note">Vi går gjennom hver forespørsel personlig.</span>' },
  { find: 'Prefer email? <a href="mailto:contact@nuevaliving.com">contact@nuevaliving.com</a>', es: '¿Prefiere el correo? <a href="mailto:contact@nuevaliving.com">contact@nuevaliving.com</a>', fr: "Vous préférez l'e-mail ? <a href=\"mailto:contact@nuevaliving.com\">contact@nuevaliving.com</a>", de: 'Lieber per E-Mail? <a href="mailto:contact@nuevaliving.com">contact@nuevaliving.com</a>', ru: 'Предпочитаете почту? <a href="mailto:contact@nuevaliving.com">contact@nuevaliving.com</a>', ar: 'تفضل البريد الإلكتروني؟ <a href="mailto:contact@nuevaliving.com">contact@nuevaliving.com</a>', nl: 'Liever per e-mail? <a href="mailto:contact@nuevaliving.com">contact@nuevaliving.com</a>', pl: 'Wolą Państwo e-mail? <a href="mailto:contact@nuevaliving.com">contact@nuevaliving.com</a>', sv: 'Föredrar ni e-post? <a href="mailto:contact@nuevaliving.com">contact@nuevaliving.com</a>', no: 'Foretrekker du e-post? <a href="mailto:contact@nuevaliving.com">contact@nuevaliving.com</a>' },
  // "Show more" (why / areas / journey grids)
  { find: 'data-expand-grid>Show More</button>', es: 'data-expand-grid>Ver más</button>', fr: 'data-expand-grid>Voir Plus</button>', de: 'data-expand-grid>Mehr anzeigen</button>', ru: 'data-expand-grid>Показать больше</button>', ar: 'data-expand-grid>عرض المزيد</button>', nl: 'data-expand-grid>Meer tonen</button>', pl: 'data-expand-grid>Pokaż więcej</button>', sv: 'data-expand-grid>Visa mer</button>', no: 'data-expand-grid>Vis mer</button>' },
  // Selected Residences card extras: price overlay prefix and the two
  // non-place-name type tags.
  // Head: page title + meta description
  { find: '<title>Nueva Living | Costa del Sol New Developments</title>', es: '<title>Obra nueva y sobre plano en la Costa del Sol | Nueva Living</title>', fr: '<title>Programmes neufs et sur plan, Costa del Sol | Nueva Living</title>', de: '<title>Neubau und Off-Plan-Immobilien, Costa del Sol | Nueva Living</title>', ru: '<title>Новостройки Коста-дель-Соль: квартиры и виллы | Nueva Living</title>', ar: '<title>عقارات جديدة وقيد الإنشاء في كوستا ديل سول | Nueva Living</title>', nl: '<title>Nieuwbouw en off-plan woningen, Costa del Sol | Nueva Living</title>', pl: '<title>Nowe osiedla i inwestycje na Costa del Sol | Nueva Living</title>', sv: '<title>Costa del Sol: nyproduktion och köp på ritning | Nueva Living</title>', no: '<title>Nybygg og boliger på tegning, Costa del Sol | Nueva Living</title>' },
  { find: 'Find and compare new-build homes across Marbella, Estepona, Benahavís and the wider Costa del Sol with personal buyer support.', es: 'Agencia inmobiliaria de obra nueva y agente del comprador para viviendas sobre plano en Marbella, Estepona, Benahavís y Nueva Andalucía, con precios reales.', fr: 'Agence immobilière du neuf et chasseur immobilier à Marbella, Estepona, Benahavís et Nueva Andalucía : programmes sur plan, prix réels et dates de livraison.', de: 'Maklerbüro für Neubau und Käufermakler für Off-Plan-Immobilien in Marbella, Estepona, Benahavís und Nueva Andalucía, mit realen Preisen und Übergabeterminen.', ru: 'Агентство недвижимости и агент покупателя для новостроек Коста-дель-Соль: Марбелья, Эстепона, Бенаавис, Нуэва-Андалусия. Реальные цены и сроки сдачи.', ar: 'وكالة عقارية للعقارات الجديدة ووكيل للمشتري في ماربيا وإستيبونا وبيناهافيس ونويفا أندلوثيا، بأسعار حقيقية ومواعيد تسليم.', nl: 'Makelaarskantoor voor nieuwbouw en aankoopmakelaar voor off-plan woningen in Marbella, Estepona, Benahavís en Nueva Andalucía, met echte prijzen.', pl: 'Agencja nieruchomości i agent kupującego dla nowych inwestycji w Marbelli, Esteponie, Benahavís i Nueva Andalucía, z prawdziwymi cenami i terminami.', sv: 'Mäklarbyrå för nyproduktion och köparmäklare för bostäder på ritning i Marbella, Estepona, Benahavís och Nueva Andalucía, med verkliga priser.', no: 'Meglerforetak for nybygg og kjøpsmegler for boliger på tegning i Marbella, Estepona, Benahavís og Nueva Andalucía, med reelle priser og datoer.' }
];

// Longest find first, so a short entry can never fire inside a longer
// string before that string's own entry has matched.
function homepageContentReplacements(locale) {
  return [...HOMEPAGE_CONTENT_ENTRIES, ...EDITORIAL_ALT_ENTRIES]
    .filter((entry) => entry[locale])
    .sort((a, b) => b.find.length - a.find.length)
    .map((entry) => [entry.find, entry[locale]]);
}

// Per-project homepage card taglines (the <p class="dev-tagline"> text on
// the "Selected Residences" grid). These come from each project's own
// project.json `card.description` (falling back to `description`), and are
// translated via each project's `i18n.<locale>.card.description` overlay --
// NOT via the literal find/replace pairs above, since this text is
// per-project data, not shared page copy. Projects/locales without a
// translated card.description simply keep the English tagline (documented
// fallback, same principle as everywhere else in this pipeline).
function projectCardTaglineReplacements(locale) {
  if (locale === DEFAULT_LOCALE) return [];
  const projectsDir = path.join(root, 'content/liora-projects');
  if (!existsSync(projectsDir)) return [];
  const replacements = [];
  for (const slug of readdirSync(projectsDir)) {
    const projectPath = path.join(projectsDir, slug, 'project.json');
    if (!existsSync(projectPath)) continue;
    const project = JSON.parse(readFileSync(projectPath, 'utf8'));
    const enTagline = project.card?.description || project.description;
    const translatedTagline = project.i18n?.[locale]?.card?.description;
    if (!enTagline || !translatedTagline || enTagline === translatedTagline) continue;
    replacements.push([`<p class="dev-tagline">${enTagline}</p>`, `<p class="dev-tagline">${translatedTagline}</p>`]);
    // The cards go through esc(), so an ampersand ("Dolce&Gabbana") is written
    // "&amp;" in the markup; the raw pair above never matched it.
    const escapedPair = [enTagline, translatedTagline].map((value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
    if (escapedPair[0] !== enTagline) replacements.push([`<p class="dev-tagline">${escapedPair[0]}</p>`, `<p class="dev-tagline">${escapedPair[1]}</p>`]);
  }
  return replacements;
}

// Homepage card gallery image alt text. Same root cause as the taglines:
// the cards are generated once in English by build_property_pages.mjs, so
// their alt attributes need mapping to each project's already-translated
// media items by index.
function projectCardAltReplacements(locale) {
  if (locale === DEFAULT_LOCALE) return [];
  const projectsDir = path.join(root, 'content/liora-projects');
  if (!existsSync(projectsDir)) return [];
  const replacements = [];
  for (const slug of readdirSync(projectsDir)) {
    const projectPath = path.join(projectsDir, slug, 'project.json');
    if (!existsSync(projectPath)) continue;
    const project = JSON.parse(readFileSync(projectPath, 'utf8'));
    const english = project.media?.items || [];
    const localized = project.i18n?.[locale]?.media?.items || [];
    if (localized.length !== english.length) continue;
    english.forEach((item, index) => {
      const en = item.alt;
      const translated = localized[index]?.alt;
      if (!en || !translated || en === translated) return;
      replacements.push([`alt="${en}"`, `alt="${translated}"`]);
    });
  }
  return replacements;
}

const switcherCss = `
    #nav .lang-switcher, .mobile-menu .lang-switcher { position: relative; }
    #nav .lang-switcher-toggle, .mobile-menu .lang-switcher-toggle {
      display: inline-flex; align-items: center; gap: 6px; cursor: pointer; list-style: none;
      color: rgba(247,244,238,0.72); font-family: 'Montserrat', Arial, sans-serif; font-size: 12px;
      font-weight: 600; letter-spacing: 0.14em; padding: 0; border: none; background: none;
      transition: color 0.2s ease;
    }
    #nav .lang-switcher-toggle:hover, #nav .lang-switcher[open] .lang-switcher-toggle { color: #f0dcb2; }
    #nav .lang-switcher-toggle::-webkit-details-marker { display: none; }
    #nav .lang-switcher-caret { width: 10px; height: 7px; }
    #nav .lang-switcher-caret path, .mobile-menu .lang-switcher-caret path { stroke: currentColor; }
    #nav .lang-switcher-panel {
      position: absolute; top: calc(100% + 12px); right: -12px; width: 320px; min-width: 320px;
      background: rgba(45,34,24,0.97); border: 1px solid rgba(247,244,238,0.18);
      box-shadow: 0 20px 48px rgba(0,0,0,0.5); backdrop-filter: blur(12px); border-radius: 0;
      padding: 0 0 10px; z-index: 40;
    }
    #nav .lang-switcher-panel-label {
      display: block; padding: 12px 14px 8px; font-size: 9px; letter-spacing: 0.24em;
      text-transform: uppercase; color: rgba(247,244,238,0.4);
    }
    #nav .lang-switcher-panel-options { display: grid; grid-template-columns: repeat(2, 1fr); }
    #nav .lang-switcher-option {
      display: flex; align-items: center; gap: 8px; padding: 10px 14px; color: rgba(247,244,238,0.78);
      font-size: 14px; font-weight: 500; letter-spacing: 0; text-decoration: none; white-space: nowrap;
    }
    #nav .lang-switcher-option:hover { background: rgba(201,164,95,0.10); }
    #nav .lang-switcher-option.is-active { background: rgba(201,164,95,0.16); color: #f7f4ee; }
    #nav .lang-switcher-check, #nav .lang-switcher-check-spacer { flex: 0 0 12px; width: 12px; height: 12px; }
    #nav .lang-switcher-check path { stroke: #d8bd85; }
    #nav [data-lang-switcher-compact] .lang-switcher-panel { width: 354px; min-width: 354px; }
    #nav [data-lang-switcher-compact] .lang-switcher-toggle {
      width: 44px; height: 44px; padding: 0; display: inline-grid; place-items: center;
      border: 1px solid rgba(216,189,133,0.5); background: rgba(255,250,242,0.05);
      color: rgba(244,234,217,0.94);
    }
    #nav .nav-dropdown { position: relative; }
    /* <summary> matches none of the #nav .nav-links a rules, so the type
       treatment is restated to keep Guides identical to its siblings.
       Scoped through .nav-links (specificity 120) because the shared
       nueva-system.css rule for the toggle is #nav-prefixed (110) and
       loads later, so a plain #nav rule here loses to it -- which is
       what left Guides a lighter weight, unshadowed and 4px shorter
       than Advisory and Contact beside it. */
    #nav .nav-links .nav-dropdown-toggle {
      display: inline; cursor: pointer; list-style: none;
      white-space: nowrap; font-family: 'Montserrat', sans-serif; font-size: 11px;
      font-weight: 500; letter-spacing: 0.16em; text-transform: uppercase;
      padding: 0 0 3px; color: #f4ead9;
      text-shadow: 0 1px 10px rgba(20,13,7,0.6);
    }
    #nav .nav-dropdown-toggle::-webkit-details-marker { display: none; }
    #nav .nav-dropdown-caret { width: 9px; height: 6px; margin-left: 6px; vertical-align: middle; transition: transform 0.2s ease; }
    #nav .nav-dropdown-caret path { stroke: currentColor; }
    #nav .nav-dropdown[open] .nav-dropdown-caret { transform: rotate(180deg); }
    #nav .nav-links .nav-dropdown[open] > .nav-dropdown-toggle { color: #d8bd85; }
    #nav .nav-dropdown-panel {
      position: absolute; top: calc(100% + 16px); left: 50%; transform: translateX(-50%);
      min-width: 264px; display: flex; flex-direction: column; padding: 10px 0;
      background: rgba(31,24,16,0.98); border: 1px solid rgba(247,244,238,0.1);
      box-shadow: 0 24px 60px rgba(0,0,0,0.55); backdrop-filter: blur(12px); border-radius: 0; z-index: 40;
    }
    /* Panel-scoped: these sit inside .nav-links, so a bare class loses to
       "#nav .nav-links a" and inherits that item's padding and colour. */
    #nav .nav-dropdown-panel .nav-dropdown-option {
      display: block; padding: 13px 26px; color: rgba(247,244,238,0.86); font-size: 11px;
      font-weight: 400; letter-spacing: 0.15em; text-transform: uppercase; text-decoration: none;
      line-height: 1.45; white-space: nowrap; border-bottom: none; text-shadow: none;
    }
    #nav .nav-dropdown-panel .nav-dropdown-option:hover { background: none; color: #d8bd85; }
    .mobile-menu .nav-dropdown { position: static; }
    /* <summary> inherits none of the .mobile-menu a rules -- restate them
       so Guides matches its sibling links, with only the caret differing. */
    .mobile-menu .nav-dropdown-toggle {
      display: inline-flex; align-items: center; gap: 7px; cursor: pointer; list-style: none;
      font-family: 'Montserrat', sans-serif; font-size: 11px; letter-spacing: 0.18em;
      text-transform: uppercase; color: rgba(250,247,242,0.7);
    }
    .mobile-menu .nav-dropdown-toggle::-webkit-details-marker { display: none; }
    .mobile-menu .nav-dropdown-caret { width: 9px; height: 6px; flex: 0 0 9px; transition: transform 0.2s ease; }
    .mobile-menu .nav-dropdown-caret path { stroke: currentColor; }
    .mobile-menu .nav-dropdown[open] .nav-dropdown-caret { transform: rotate(180deg); }
    .mobile-menu .nav-dropdown-panel {
      position: static; transform: none; min-width: 0; width: 100%; margin: 6px 0 2px;
      padding: 0; background: none; border: none; box-shadow: none; backdrop-filter: none;
      display: flex; flex-direction: column; gap: 14px;
    }
    .mobile-menu .nav-dropdown-option {
      padding: 0 0 0 16px; font-size: 10px; letter-spacing: 0.16em;
      color: rgba(250,247,242,0.5); white-space: normal;
      border-left: 1px solid rgba(250,247,242,0.14);
    }
    .mobile-menu .nav-dropdown-option:hover { color: #d8bd85; border-left-color: rgba(216,189,133,0.6); }
    .mobile-menu .lang-switcher-panel { position: static; margin-top: 8px; border: none; background: transparent; box-shadow: none; padding-left: 12px; display: block; }
    .mobile-menu .lang-switcher-option { color: inherit; }
`;

function renderSwitcherHtml(locale, forMobile) {
  const current = localeMeta(locale);
  const options = LOCALES.map((meta) => {
    // Absolute path -- see the matching comment in
    // scripts/lib/i18n.mjs's renderLanguageSwitcher() for why: a bare
    // relative "index.html" (English's case, no urlPrefix) gets silently
    // mis-rewritten by Netlify's link post-processing, which doesn't
    // understand this page's <base href="../"> tag.
    const href = `/${meta.urlPrefix ? `${meta.urlPrefix}/` : ''}index.html`;
    const active = meta.code === locale;
    return `<a class="lang-switcher-option${active ? ' is-active' : ''}" href="${href}" lang="${meta.htmlLang}" ${active ? 'aria-current="true"' : ''}>${active ? LANG_CHECK_ICON : LANG_CHECK_SPACER}${meta.nativeLabel}</a>`;
  }).join('\n              ');
  const inner = `<details class="lang-switcher" data-lang-switcher>
      <summary class="lang-switcher-toggle" aria-label="${t('lang.switcherLabel', locale)}">
        <span class="lang-switcher-code">${current.code.toUpperCase()}</span>
        <svg class="lang-switcher-caret" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5 6 6.5 11 1.5" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </summary>
      <div class="lang-switcher-panel" role="menu">
        <span class="lang-switcher-panel-label">${t('lang.switcherLabel', locale)}</span>
        <div class="lang-switcher-panel-options">
              ${options}
        </div>
      </div>
    </details>`;
  return forMobile ? inner : `<li>${inner}</li>`;
}

const siteUrl = 'https://nuevaliving.com';
function hreflangBlock() {
  // Directory form, matching the canonical and the sitemap.
  const lines = LOCALES.map((m) => `  <link rel="alternate" hreflang="${m.hreflang}" href="${siteUrl}/${m.urlPrefix ? `${m.urlPrefix}/` : ''}">`);
  lines.push(`  <link rel="alternate" hreflang="x-default" href="${siteUrl}/">`);
  return lines.join('\n');
}

const written = [];

for (const meta of LOCALES) {
  if (meta.code === DEFAULT_LOCALE) continue;
  const locale = meta.code;
  let html = source;

  // <html lang/dir>
  html = html.replace('<html lang="en">', `<html lang="${meta.htmlLang}" dir="${meta.dir}">`);

  // <base> so every existing relative asset/page reference resolves
  // correctly from one directory deeper, exactly as on the property pages.
  html = html.replace(
    '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />\n  <base href="../">'
  );

  // Language switcher is inserted first, while the surrounding English
  // text is still literal and easy to anchor on; nav/footer text
  // translation runs after so it also picks up the switcher's own labels
  // (harmless no-op for those) in one consistent pass.
  // Anchored on the Instagram item, which is the last static element in the
  // right-hand nav (the shortlist heart is appended there at runtime), so the
  // switcher lands between the divider and the social icon. A silent no-op
  // here would drop the switcher entirely, so the anchor is asserted.
  // The footer comes from the shared module, for the same reason the other
  // locale builders take it that way: the entry table below translates the
  // homepage's own copy, not chrome that is generated.
  html = replaceFooter(html, locale);

  if (!html.includes('<li class="nav-social-item">')) {
    throw new Error('nueva-living-home.html is missing the nav-social-item switcher anchor.');
  }
  html = html.replace(
    '<li class="nav-social-item">',
    `${renderSwitcherHtml(locale, false)}\n          <li class="nav-social-item">`
  );
  // Matched by pattern, not by the link's label: the label has been
  // renamed twice, and each time this anchor stopped matching the mobile
  // switcher silently vanished from every locale homepage.
  // Anchored on the drawer's email action, which is now its last element
  // before the switcher -- the Contact link no longer ends the drawer.
  html = html.replace(
    /(<a class="mobile-menu-action mobile-menu-action--secondary"[\s\S]*?<\/a>\n    <\/div>)\n  <\/div>/,
    `$1\n    ${renderSwitcherHtml(locale, true)}\n  </div>`
  );

  // Card image alts run before the text tables: some alts contain area
  // names that those tables rewrite, which would stop the full-alt match
  // from ever firing.
  for (const [find, replace] of projectCardAltReplacements(locale)) {
    html = html.split(find).join(replace);
  }

  // Nav / footer chrome
  for (const [find, replace] of navFooterReplacements(locale)) {
    html = html.split(find).join(replace);
  }

  // Hero and marketing sections
  for (const [find, replace] of homepageContentReplacements(locale)) {
    html = html.split(find).join(replace);
  }

  // Per-project card taglines on the "Selected Residences" grid
  for (const [find, replace] of projectCardTaglineReplacements(locale)) {
    html = html.split(find).join(replace);
  }

  // Reciprocal hreflang + this locale's own canonical and social tags,
  // right after <title> (a stable, unique anchor). Locale homepages
  // previously shipped with no canonical at all, since build_dist's
  // injectSeo only covers pages that have a pageMeta entry.
  const localeTitle = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || 'Nueva Living';
  const localeDesc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  html = html.replace(
    /(<title>[^<]*<\/title>)/,
    `$1\n${hreflangBlock()}\n${seoTags('index.html', locale, { title: localeTitle, description: localeDesc })}\n${pageSchema({ outputPath: 'index.html', locale, title: localeTitle, description: localeDesc })}`
  );

  // Switcher styling + close-on-outside-click script + RTL/Arabic assets
  html = html.replace('</style>\n</head>', `${switcherCss}\n  </style>\n</head>`);
  if (isRtl(locale)) {
    html = html.replace(
      '</head>',
      `  <link rel="stylesheet" href="../assets/liora/liora-rtl.css?v=${rtlCssVersion}">\n</head>`
    );
  }
  html = html.replace('</body>', `  ${LANG_SWITCHER_SCRIPT}\n</body>`);

  const outPath = path.join(root, meta.urlPrefix, 'index.html');
  mkdirSync(path.dirname(outPath), { recursive: true });
  html = localizeInternalLinks(html, locale);
  html = localizeCardPrices(html, locale);
  html = qualifyFragmentLinks(html, `${meta.urlPrefix}/index.html`, locale);
  writeFileSync(outPath, html);
  written.push(`${meta.urlPrefix}/index.html`);
}

// The English homepage also gets the switcher (so users can navigate INTO
// a locale, not just back out of one) and the reciprocal hreflang set.
// Text stays English; no <base>, no RTL assets, no lang/dir change needed.
let englishHtml = source;
if (!englishHtml.includes('data-lang-switcher')) {
  if (!englishHtml.includes('<li class="nav-social-item">')) {
    throw new Error('nueva-living-home.html is missing the nav-social-item switcher anchor.');
  }
  englishHtml = englishHtml.replace(
    '<li class="nav-social-item">',
    `${renderSwitcherHtml(DEFAULT_LOCALE, false)}\n          <li class="nav-social-item">`
  );
  englishHtml = englishHtml.replace(
    /(<a class="mobile-menu-action mobile-menu-action--secondary"[\s\S]*?<\/a>\n    <\/div>)\n  <\/div>/,
    `$1\n    ${renderSwitcherHtml(DEFAULT_LOCALE, true)}\n  </div>`
  );
  englishHtml = englishHtml.replace('</style>\n</head>', `${switcherCss}\n  </style>\n</head>`);
  englishHtml = englishHtml.replace(
    /(<title>[^<]*<\/title>)/,
    `$1\n${hreflangBlock()}`
  );
  englishHtml = englishHtml.replace('</body>', `  ${LANG_SWITCHER_SCRIPT}\n</body>`);
  writeFileSync(sourcePath, englishHtml);
  written.push('nueva-living-home.html (switcher + hreflang added)');
}

console.log(JSON.stringify({ written }, null, 2));

# SEO log

One entry per run, newest first. Not built into the site. Compare a change over the same
number of days before and after the date it was **merged**, not the date of the run.

## 2026-12-21, branch `seo/20261221` (awaiting the owner's review)

Still unmerged when this ran: `seo/20261209`, `seo/20261211`, `seo/20261214`, `seo/20261216`. Their
pages were left alone (Elviria Hills, es purchase-costs guide, sv/es San Pedro, the segment pages,
es/nl Nueva Andalucia, sv Benalmádena, Bel Air, Tyrian, the area-guide titles in
`content/nueva-areas.json`). The purchase-costs guide keeps its "(2026)" for the same reason: its
Spanish title line is edited in `seo/20261209`. This file and `content/sitemap-lastmod.json` need a
small merge and a rebuild.

**Numbers, 23 Nov to 20 Dec 2026 against 26 Oct to 22 Nov (GA4):**

| | Now | Before |
| --- | --- | --- |
| Sessions | 330 | 403 |
| Direct sessions / key events | 97 / 7 | 121 / 11 |
| Organic Search sessions / key events | 84 / 2 | 85 / 7 |
| AI Assistant sessions / key events | 81 / 4 | 96 / 15 |
| Organic Social sessions / key events | 62 / 1 | 59 / 0 |
| Key events, all | 14 | 37 |

Key events fell by more than half in every channel at once, AI Assistant most. That looks like
the whole site (season, or the event itself), not search: worth checking that the enquiry forms
still fire their event (`node tools/forms/test_forms.mjs`, and GA's real-time view on a test
submission). Not done in this run.

Google, 21 Nov to 18 Dec: 72 clicks, 9,628 impressions, position 33.7 (66 / 8,989 / 33.0 on 18 Dec).
The landing-page and query reports were read as their first 250 rows; nl area pages were not among
them, so their figures are missing this time.

**Earlier changes.** `seo/20261218` merged 18 December: two days, nothing to read
(property-estepona-pool-villas en 30 at 6.5, 1 click; baseline 32 at 7.1, 1 click).
`seo/20261207` merged 10 December, eleven days of a 28-day window: es/area-marbella 496 at 55.2
(378 at 55.6), es/area-estepona 252 at 51.6 (204 at 53.7), es/area-benahavis 119 at 44.9 (156 at
45.3), area-casares 133 at 32.9 (116 at 31.0), es/area-casares 46 at 11.4 (41 at 13.7),
cortijo-blanco en 347 at 23.7, 1 click (324 at 25.1). Control area-mijas-fuengirola en 74 at 40.5
(97 at 42.5). Still no difference between changed pages and the control. Compare around 7 January.

**Changed:**

1. `property-aida`, title, ten languages. It led with "furnished by Bentley Home" and said
   "Residences in Marbella", with neither the Golden Mile nor a price. Now: name, Marbella, Golden
   Mile (Milla de Oro, Złota Mila, Золотая миля, الميل الذهبي), the home type in the local search
   word (dúplex, Neubau, nieuwbouw, lägenheter, leiligheter) and the record's starting price,
   €4,500,000 (skyline duplex penthouse, + VAT on the page). Baseline en: 38 at 10.2, 2 clicks;
   "aida marbella" 9 at 20.9, "aida by bentley home en marbella golden mile" 2 at 6.5, "aida price"
   1 at 3.0.
2. `property-design-hills-marbella`, title, ten languages: adds the starting price from the
   May 2026 price list, €4,750,000. Baseline es 23 at 13.0, 1 click; "design hills marbella" 12 at
   16.0, 0 clicks.
3. Six English guide titles lose "(2026)": how-buying-works, off-plan-vs-resale, warranties,
   mortgage (Habeno), buying from Norway, Sweden, the Netherlands. From 1 January the year reads as
   last year's page. The locale titles never carried it. "New-Build Prices by Area (2026 Data)"
   keeps it: the data is 2026's.

**Expect:** 1 and 2 are click-through tests on pages at positions 10 to 16; a click or two in 28
days is the most these volumes can show. 3 protects CTR from January.

**Ideas for later runs:**

- Swedish "till salu i" queries for places without a Swedish page of their own: "fastigheter till
  salu i new golden mile estepona" 66 at 35.2, "lägenheter till salu i ..." 27 at 43.6; "fastigheter
  till salu i la quinta benahavis" 28 at 42.6, "lägenheter ..." 16 at 43.3, en "new build
  properties for sale in la quinta benahavis" 31 at 56.0. La Quinta has no page; check which
  projects sit there before writing one.
- "fastigheter till salu i casares" 43 at 36.0 and "lägenheter till salu i casares" 15 at 40.5:
  sv/area-casares H1 changed 10 December; wait for January.
- "new build penthouses near estepona" 42 at 16.6 and new-build-apartments-penthouses-estepona 124
  at 27.8: segment page, wait for `seo/20261211`.
- de/property-tierra-viva 17 at 7.5, 0 clicks: a price title once the currency and VAT basis is
  confirmed with the developer.
- es guides on page one with no clicks: guide-how-buying-works 19 at 6.5, guide-buying-from-sweden
  21 at 7.3, guide-mortgage-habeno 17 at 10.1 ("habeno" 13 at 7.2), guide-bank-guarantee 25 at 11.4.
  The queries are below Search Console's threshold.

## 2026-12-18, branch `seo/20261218` (awaiting the owner's review)

Still unmerged when this ran: `seo/20261209`, `seo/20261211`, `seo/20261214`, `seo/20261216`. Their
pages were left alone, the segment pages included. Their log entries live on those branches; this
file, `content/nueva-areas.json` (different lines) and `content/sitemap-lastmod.json` need a small
merge and a rebuild.

**Numbers, 20 Nov to 17 Dec 2026 against 23 Oct to 19 Nov (GA4):**

| | Now | Before |
| --- | --- | --- |
| Sessions | 365 | 382 |
| Organic Search sessions / key events | 89 / 2 | 90 / 7 |
| AI Assistant sessions / key events | 88 / 7 | 86 / 13 |
| Direct sessions / key events | 107 / 9 | 117 / 9 |
| Organic Social sessions | 74 | 47 |
| Paid Social sessions | 0 | 35 |
| Key events, all | 19 | 33 |

Google, 28 days: 66 clicks, 8,989 impressions, position 33.0 (landing-page report). Google's own
AI answers: 445 impressions, 17 clicks (577 and 19 before). Search Console had no data for 17 December.

**Earlier changes:** `seo/20261207` merged 10 December, `seo/20261213` merged 13 December: about a
week of a 28-day window, too early to judge. Now against the 7 December baseline: nl/area-estepona
523 at 41.6 (530 at 43.5), nl/area-marbella 190 at 53.5 (242 at 52.8), nl/area-benahavis 183 at 27.5
(158 at 27.7), es/area-marbella 495 at 55.0 (378 at 55.6), es/area-estepona 243 at 51.5 (204 at 53.7),
sv/area-casares 146 at 30.4 (138 at 30.0), cortijo-blanco en 334 at 23.1 (324 at 25.1). Control
nl/area-mijas-fuengirola 216 at 39.5 (244 at 41.3), en 68 at 40.5 (97 at 42.5). The control moved up
about as much as the changed pages, so nothing here shows an effect yet. Compare around 7 January.

**Changed:**

1. `property-estepona-pool-villas`, title, ten languages: now name, finished / ready to move in,
   starting price. Baseline en: 32 at 7.1, 1 click.
2. `property-altamira-hills-residences`, title and description, ten languages. The nine locales used
   the generated title with the name last and no price; descriptions ran to 180+ characters.
   Baseline: en 24 at 10.5, 0 clicks; es 13 at 14.4 (URL without `.html`). "altamira marbella" 3 at 6.0.
3. `sv/area-nueva-andalucia`, title, description, H1: the H1 did not say "nyproduktion". Baseline
   35 at 23.0, 0 clicks; "nybyggnation fastigheter till salu i aloha nueva andalucia" 25 at 45.0.
4. `ar/property-meridian-golf-villas`, title: the generated one said "a villa in Estepona" in the
   singular, without the full name or a price. Baseline 13 at 12.2, 0 clicks.

**Expect:** 1, 2 and 4 are click-through tests on pages at positions 7 to 14; one or two clicks in
28 days is the most these volumes can show, and is still noise. 3 is a position bet.

**For the owner, not changed:** the v2 project template, and so the fact block, prints "plus VAT" beside the price
on 26 projects whose own source note says the price list does not say whether VAT is included
(both project pages 1 and 2 above among them). The wording is the template's default
(`scripts/lib/property_v2.mjs`, followed by `scripts/lib/fact_brief.mjs`). Confirm with the developers, or drop the tax words where the basis is
unknown. The new titles and descriptions do not mention VAT.

**Ideas for later runs:**

- New Golden Mile: four Swedish "till salu i new golden mile estepona" queries, 180 impressions at
  35 to 48, while `new-build-homes-new-golden-mile` ranks in English (235 at 54.8) and the Swedish
  page is not in the top 100. Segment page: wait for `seo/20261211`, then put Estepona and
  "fastigheter till salu" in the Swedish title and link to it from sv/area-estepona.
- es/new-build-villas-marbella 98 at 18.6, 1 click; "villa obra nueva marbella" 64 at 26.8. Same wait.
- es/area-casares 46 at 11.4, 0 clicks: H1 changed on 10 December, wait until January.

## 2026-12-07, branch `seo/20261207` (awaiting the owner's review)

First run: no earlier changes to evaluate.

**Baseline, 9 Nov to 6 Dec 2026 against 12 Oct to 8 Nov (GA4):**

| | Now | Before |
| --- | --- | --- |
| Sessions | 398 | 458 |
| Organic Search sessions | 94 | 140 |
| AI Assistant sessions | 100 | 68 |
| Key events, all / organic / AI | 33 / 3 / 12 | 24 / 8 / 9 |
| Google clicks | 71 | 90 |
| Google impressions | 8,483 | 8,844 |
| Average position | 31.0 | 27.3 |

Search Console data for the last two or three days was not complete on the day of the run.

**Changed:**

1. H1 of four area guides, all ten languages. The titles said "Nieuwbouw / Obra nueva /
   Nyproduktion ..." while no H1 named new-build at all. The H1 now opens with the same
   phrase as the title. Titles and descriptions are unchanged.
2. `property-cortijo-blanco-villa-collection`, all ten languages: title names Cortijo Blanco
   as the place of sale; first FAQ answers "which villas are for sale in Cortijo Blanco"
   with plots and prices from the record. English description rewritten; its "900 m from
   the beach" had no support elsewhere in the record and is gone.

**Baseline per page (28 days, impressions at average position, clicks):**

| Page | en | nl | es | sv | de |
| --- | --- | --- | --- | --- | --- |
| area-estepona | 45 at 39.0, 0 | 530 at 43.5, 0 | 204 at 53.7, 0 | 187 at 31.9, 0 | 15 at 20.7, 0 |
| area-marbella | 31 at 31.1, 0 | 242 at 52.8, 0 | 378 at 55.6, 1 | 28 at 35.4, 0 | 95 at 44.6, 0 |
| area-benahavis | 38 at 27.6, 0 | 158 at 27.7, 0 | 156 at 45.3, 0 | 45 at 34.5, 0 | not in top 100 |
| area-casares | 116 at 31.0, 0 | 13 at 16.5, 0 | 41 at 13.7, 0 | 138 at 30.0, 0 | not in top 100 |
| cortijo-blanco | 324 at 25.1, 1 | not in top 100 | 61 at 14.0, 0 | not in top 100 | not in top 100 |

Queries to follow: "villas for sale cortijo blanco" 162 at 18.6; "property for sale cortijo
blanco" 182 at 30.7; "nieuwbouw estepona" 277 at 42.3; "nieuwbouw marbella" 220 at 52.1;
"nieuwbouw benahavis" 170 at 32.0; "obra nueva marbella" 129 at 55.5; "nybyggnation
fastigheter till salu i casares" 94 at 25.8; "new build properties for sale in casares" 83
at 35.7.

**Left alone as a comparison:** `area-mijas-fuengirola` has the same H1 gap (nl 244 at 41.3,
en 97 at 42.5, sv 17 at 16.7). Its H1 was not touched, so it shows what the four would have
done anyway.

**Ideas for later runs:**

- `new-build-apartments-penthouses-estepona`: "ready to move in penthouses estepona" 18 at
  8.2 and "new build penthouses near estepona" 27 at 13.2. Needs a list of finished
  penthouses, and no Estepona penthouse project is recorded as completed today.
- `new-build-villas-costa-del-sol`: "new built villa costa costa del sol" 98 at 20.1. Google
  still reports it mostly under the URL without `.html`, which already answers 301.
- `sv/guide-off-plan-vs-resale`: 214 impressions, but the queries are about buying in Sweden.
  Not worth chasing.

## 2026-12-13: AI-assistant readiness (branch seo/20261213, not published)

Not driven by a query: four items from an AI-readiness audit, done on every project page at once.

- **Schema, all 134 project pages in ten languages.** The Product no longer says
  `brand: Nueva Living` (we do not build the homes) and no longer carries `areaServed` (not a
  Product property). The page node is now a `RealEstateListing` with `datePosted` (first commit of
  the record, kept in `content/listing-dates.json`, never before the 13 July 2026 launch) and the
  same content-hash `dateModified` as before, `mainEntity` pointing to the Product, and
  `contentLocation` as a Place with a PostalAddress (locality only where the record makes the
  municipality clear). Each home on the price list is an Offer inside the AggregateOffer, with
  price, `numberOfBedrooms` and `floorSize` in MTK where its row gives them.
- **Fact block** ("X i korthet") ahead of the marketing copy on every project page: location,
  price range with the locale's tax wording, bedrooms, completion, build stage.
- **llms.txt** now has a section per language linking that language's home, developments, areas,
  connector page and (sv, no, nl) its own market guide.
- **Press note draft** at `docs/press/2026-12-ai-search.md`. Not sent.

**What to measure next run (28 days before and after the merge date):** AI Assistant sessions to
project pages and their key events (Nov baseline: 114 AI-assistant sessions, about 10% key-event
rate); landing pages from chatgpt.com, claude.ai and perplexity.ai in non-English folders, which
should appear if the locale links in llms.txt are used. 100-odd sessions a month is noise for any
single page: judge the channel, not a page.

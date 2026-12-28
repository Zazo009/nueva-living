# SEO log

One entry per run, newest first. Not built into the site. Compare a change over the same
number of days before and after the date it was **merged**, not the date of the run.

## 2026-12-28, branch `seo/20261228` (awaiting the owner's review)

Still unmerged when this ran: `seo/20261209`, `seo/20261211`, `seo/20261214`, `seo/20261216`,
`seo/20261221`, `seo/20261223`. Their pages were left alone. This file and
`content/sitemap-lastmod.json` need a small merge and a rebuild.

**Numbers, 30 Nov to 27 Dec 2026 against 2 to 29 Nov (GA4):**

| | Now | Before |
| --- | --- | --- |
| Sessions | 240 | 412 |
| Direct sessions / key events | 66 / 2 | 144 / 15 |
| Organic Search sessions / key events | 64 / 2 | 91 / 4 |
| Organic Social sessions / key events | 53 / 0 | 48 / 1 |
| AI Assistant sessions / key events | 52 / 2 | 109 / 14 |
| Paid Social sessions / key events | 0 / 0 | 13 / 3 |
| Key events, all | 6 | 38 |
| Google clicks / impressions / position | 63 / 10,516 / 35.8 | 87 / 8,379 / 29.7 |

Read: the 250 landing pages and the 250 queries with most impressions, of 614 and 582; the rest have
three impressions or fewer. The last days of the window are probably incomplete in Search Console.
The landing pages behind the AI Assistant sessions were not read.

**Earlier changes.** `seo/20261225` merged 25 December: nothing to read yet
(es/property-mirlo-residences 11 at 8.4; no/property-san-pedro-ribera-residences 19 at 3.1; area-nueva-andalucia
69 at 36.2). `seo/20261218` merged 18 December: property-estepona-pool-villas en 32 at 7.0, 1 click
(baseline 32 at 7.1, 1); property-altamira-hills-residences en 16 at 9.5, es 12 at 13.9, 0 clicks;
sv/area-nueva-andalucia 86 at 26.2, 0 clicks (35 at 23.0); ar/property-meridian-golf-villas 7 at 15.3
(13 at 12.2). `seo/20261207` merged 10 December, 18 days of a 28-day window: nl/area-estepona 519 at
44.6 (530 at 43.5), nl/area-marbella 195 at 55.2 (242 at 52.8), nl/area-benahavis 175 at 29.5 (158 at
27.7), es/area-marbella 391 at 54.9 (378 at 55.6), es/area-estepona 248 at 52.7 (204 at 53.7),
es/area-casares 44 at 12.2 (41 at 13.7), sv/area-casares 154 at 33.8 (138 at 30.0), sv/area-estepona
215 at 32.3 (187 at 31.9), area-casares 151 at 31.9, 1 click (116 at 31.0), de/area-marbella 142 at
49.0 (95 at 44.6), cortijo-blanco en 366 at 25.2, 1 click (324 at 25.1). Control
nl/area-mijas-fuengirola 216 at 40.9 (244 at 41.3), en 68 at 42.4, 1 click (97 at 42.5). No effect
visible. Final reading around 7 January.

**Changed**, title and description, ten languages each. All three are real, public project names that
already rank on page one for small numbers of searches:

1. `property-maralto-estepona`: the nine translations used the generated title ("Lägenhet i Estepona —
   Maralto Estepona"). Now name first, new-build in the local word, starting price €580,000 (September
   2026 list). Baseline: en 7 at 4.0, sv 4 at 9.3, pl 4 at 3.8, ar 3 at 25.3, nl 3 at 8.7, 0 clicks;
   "maralto estepona" 4 at 9.3. The English `seo.description` said "1-3 bed"; the list has two and
   three bedrooms only.
2. `property-haiku-estepona`: starting price €505,000 in the title (26 October 2026 list); ten
   descriptions of 150 to 199 characters cut to 155 or less, and they now name the New Golden Mile.
   Baseline: sv 8 at 5.6, en 4 at 6.8, 0 clicks; es 4 at 6.8, 1 click; "haiku estepona" 5 at 4.4.
3. `property-biubay`: "Biubay Estepona", as it is searched, and starting price €6,500,000 (29 October
   2026 list); ten descriptions of 182 to 222 characters cut to 155 or less. Baseline: sv 10 at 6.3
   over two rows, 1 click, no 4 at 2.8; "biubay estepona" 6 at 8.3, 1 click.

**Expect:** click-through, not position. At about 45 impressions in all, one or two more clicks in 28
days is the most that can show, and that is noise.

**For the owner, not changed:** the Maralto page says apartments start at EUR 569,000 and duplex
penthouses at EUR 580,000 in the residence cards, while its price list starts at EUR 580,000 for an
apartment and EUR 995,000 for a penthouse. The record does not say where the card figures come from.

**Key events: 6 against 38.** Still not explained; follow one real enquiry in GA's real-time view.

**Ideas for later runs:**

- es/property-nacare 13 at 27.5, "nacare estepona" 8 at 27.6: the name is searched, the page ranks low.
- property-miramar-urban-residences 6 at 4.5 and property-mijas-golf-park-residences 7 at 5.3: generated
  titles in nine languages, no price.
- "mäklare aloha park" 22 at 2.9 and "real estate agent aloha park" 19 at 2.0, 0 clicks: find which page
  answers them before doing anything.
- new-build-villas-costa-del-sol 395 at 22.6, 1 click; nl/new-build-villas-estepona 78 at 10.6, 0 clicks:
  wait for `seo/20261211`.

## 2026-12-25, branch `seo/20261225` (awaiting the owner's review)

Still unmerged when this ran: `seo/20261209`, `seo/20261211`, `seo/20261214`, `seo/20261216`,
`seo/20261221`, `seo/20261223`. Their pages were left alone, the es and nl Nueva Andalucía guides
among them. This file, `content/nueva-areas.json` (different lines) and
`content/sitemap-lastmod.json` need a small merge and a rebuild.

**Numbers, 27 Nov to 24 Dec 2026 against 30 Oct to 26 Nov (GA4):**

| | Now | Before |
| --- | --- | --- |
| Sessions | 262 | 419 |
| Direct sessions / key events | 79 / 2 | 131 / 15 |
| Organic Search sessions / key events | 65 / 2 | 95 / 6 |
| AI Assistant sessions / key events | 60 / 1 | 105 / 16 |
| Organic Social sessions / key events | 51 / 0 | 48 / 1 |
| Paid Social sessions / key events | 0 / 0 | 35 / 3 |
| Key events, all | 5 | 42 |

The landing-page report was read for its first 750 rows (sorted by clicks). The query report lists
812 queries; only 500 of them were captured, so a query missing here may still exist. Query rows show
7,229 impressions and 6 clicks (5,331 and 21 before); Google hides the rarer queries, clicks included.
Chrome's connection was unstable, and the per-source landing pages for AI assistants were not read.

**Earlier changes.** `seo/20261218` merged 18 December, a week: property-estepona-pool-villas en 32 at
6.7, 1 click; property-altamira-hills-residences en 16 at 13.8, 0 clicks, es 12 at 13.9, 0 clicks (URL
without `.html`). Too early. `seo/20261207` merged 10 December, half of a 28-day window, against its
9 Nov to 6 Dec baseline: nl/area-estepona 523 at 43.9 (530 at 43.5), nl/area-marbella 190 at 55.0 (242
at 52.8), nl/area-benahavis 174 at 28.2 (158 at 27.7), es/area-marbella 421 at 55.2 (378 at 55.6),
es/area-estepona 247 at 52.3 (204 at 53.7), es/area-benahavis 121 at 44.9 (156 at 45.3), area-casares
142 at 32.3, 1 click (116 at 31.0), de/area-marbella 132 at 47.8 (95 at 44.6), cortijo-blanco en 371
at 24.5, 1 click (324 at 25.1). Control: nl/area-mijas-fuengirola 222 at 39.6 (244 at 41.3), en 64 at
40.8, 1 click (97 at 42.5). No sign that the H1 change moved a position. Final reading around 7 January.

**Changed:**

1. `property-mirlo-residences`, title and description, ten languages. The nine translations used the
   generated title ("Apartamentos y áticos en Mijas y Fuengirola — Mirlo"): name last, no price.
   Now name, Mijas, new-build in the local word and the record's starting price, €213,000 (October
   2026 list). Descriptions cut from 170-200 characters to 155 or less; "with terraces" is gone from
   them, because three of the 17 homes are listed without one. Baseline es 13 at 8.4, 0 clicks.
2. `property-san-pedro-ribera-residences`, title and description, ten languages: starting price
   €617,400 in the title. "Private solariums" became "solarium or terrace", since ground-floor
   apartments have a terrace. German lost a double full stop. Baseline no 19 at 3.1, 0 clicks; the
   query is below Search Console's threshold.
3. `area-nueva-andalucia`, English title, description, H1: they led with "Golf Valley", and the H1 did
   not name new developments. Baseline 63 at 34.1, 0 clicks (7 at 7.9 before).
   In the same guide's descriptions, a broken spelling of Los Naranjos in Arabic and a missing word in
   French ("à minutes de") are corrected.

**Expect:** 1 and 2 are click-through tests; one or two clicks in 28 days is the most these volumes
can show, and is still noise. 3 is a position bet.

**Key events are down to 5 from 42**, in every channel at once. Sessions fell 37 %, so traffic alone
does not explain it. Not investigated further in this run: follow one real enquiry in GA's real-time view.

**Ideas for later runs:**

- `new-build-villas-costa-del-sol` 379 at 23.1, 1 click (104 at 26.8): "building villa in costa del sol"
  165 at 29.1. Edited in `seo/20261211`; merge that first.
- nl/new-build-villas-estepona 61 at 10.5, 0 clicks. Same wait.
- es/new-build-villas-marbella 110 at 20.4 (73 at 41.9); "villa obra nueva marbella" 80 at 27.5. Same wait.
- de/property-tierra-viva 21 at 7.5 and property-marea 16 at 6.1, 0 clicks: a price in the title once
  the currency and VAT basis is confirmed with the developer.
- guide-agency-developer-or-buyers-agent, a month old: no 27 at 22.0, en 17 at 35.2, es 12 at 9.2, 0
  clicks. The queries seen ("käufermakler", "köparmäklare") do not name Spain. Wait for more data.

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

# SEO log

One entry per run, newest first. Not built into the site. Compare a change over the same
number of days before and after the date it was **merged**, not the date of the run.

## 2026-12-30, branch `seo/20261230` (awaiting the owner's review)

Still unmerged when this ran: `seo/20261209`, `seo/20261211`, `seo/20261214`, `seo/20261216`,
`seo/20261221`, `seo/20261223`, `seo/20261228`. Their pages were left alone. This file and
`content/sitemap-lastmod.json` need a small merge and a rebuild.

**Numbers, 2 to 29 Dec 2026 against 4 Nov to 1 Dec (GA4):**

| | Now | Before |
| --- | --- | --- |
| Sessions | 230 | 401 |
| Direct sessions / key events | 65 / 1 | 143 / 16 |
| Organic Search sessions / key events | 57 / 2 | 95 / 3 |
| AI Assistant sessions / key events | 55 / 2 | 100 / 12 |
| Organic Social sessions / key events | 47 / 0 | 49 / 1 |
| Paid Social sessions / key events | 0 / 0 | 7 / 3 |
| Key events, all | 5 | 36 |
| Google clicks / impressions / position | 62 / 10,717 / 36.7 | 87 / 8,515 / 29.9 |

Read: all 606 landing-page rows and 500 of 584 queries for the current period; the first 250 of 722
landing-page rows for the period before. The last days are probably incomplete in Search Console. The
landing pages behind the AI Assistant sessions were not read.

Half of the lost Google clicks are one page: property-altamira-hills-residences had 12 clicks in the
earlier period (en 8, es 4) and has none now. The clicks were already gone on 18 December, before its
title changed, so the title is not the cause.

**Earlier changes.** `seo/20261225` merged 25 December, too early: es/property-mirlo-residences 12 at
7.8, 0 clicks; no/property-san-pedro-ribera-residences 19 at 3.1, 0 clicks; area-nueva-andalucia 68 at
39.2, 0 clicks. `seo/20261218` merged 18 December, 12 days: property-estepona-pool-villas en 30 at 7.2,
1 click (32 at 7.1, 1); property-altamira-hills-residences en 13 at 9.8, es 11 at 14.4, 0 clicks;
sv/area-nueva-andalucia 97 at 27.2, 0 clicks (35 at 23.0); ar/property-meridian-golf-villas 7 at 15.3,
0 clicks. `seo/20261207` merged 10 December, 20 days of a 28-day window: nl/area-estepona 513 at 45.0
(530 at 43.5), nl/area-marbella 194 at 55.4 (242 at 52.8), nl/area-benahavis 176 at 30.7 (158 at 27.7),
es/area-marbella 360 at 54.5 (378 at 55.6), es/area-estepona 244 at 53.3 (204 at 53.7), es/area-casares
46 at 12.2 (41 at 13.7), sv/area-casares 151 at 34.2 (138 at 30.0), sv/area-estepona 213 at 32.2 (187
at 31.9), area-casares 151 at 34.1, 1 click (116 at 31.0), de/area-marbella 184 at 53.0 (95 at 44.6),
cortijo-blanco en 357 at 25.7, 1 click (324 at 25.1). Control nl/area-mijas-fuengirola 214 at 42.0 (244
at 41.3), en 64 at 46.8, 1 click (97 at 42.5). Still no effect. Final reading around 7 January.

**Changed**, title and description, ten languages each:

1. `property-nacare`: the title is now "Nacare Estepona", as it is searched, with the starting price
   €2,500,000 (6 May 2026 list). Descriptions cut to 155 characters or less. Baseline: es 13 at 27.9,
   sv 2 at 8.5, no 1 at 1.0, 0 clicks; "nacare estepona" 8 at 27.6, "nacare" 3 at 17.3.
2. `property-miramar-urban-residences`: the nine translations used the generated title ("Apartamento en
   Mijas y Fuengirola — Miramar Urban": singular, name last, no price). Now name, Mijas, new-build in the
   local word and €458,000 (November 2026 release). Descriptions gain delivery and price. No tax wording:
   the developer does not say whether VAT is included. Baseline en 5 at 4.2, ru 4 at 7.3, 0 clicks.
3. `property-mijas-golf-park-residences`: same title problem; the English title was "Mijas Golf Park
   Residences - Mijas". Now €269,000 (2 September 2026 list). Descriptions were up to about 200
   characters. Completion is worded as an estimate, since the building licence is itself only expected in
   the second quarter of 2027. Baseline en 5 at 6.2, pl 1 at 43.0, 0 clicks.

**Expect:** 2 and 3 are click-through tests, 1 mostly a relevance test on a searched name. About 30
impressions in all: one click more or less in 28 days proves nothing.

**Key events: 5 against 36.** Still not explained; follow one real enquiry in GA's real-time view.

**Ideas for later runs:**

- Seven branches are waiting. Merging them matters more than another title: the pages with real volume
  (`new-build-villas-costa-del-sol` 400 at 22.2, 1 click; nl/new-build-villas-estepona 87 at 10.7, 0
  clicks; es/new-build-villas-marbella 112 at 21.5, 1 click) are held by `seo/20261211`.
- guide-off-plan-vs-resale en 32 at 8.6, 0 clicks: read its queries first.
- pl/area-marbella 29 at 14.4, 0 clicks; "nowe osiedla w marbelli" 16 at 14.3, "osiedla w budowie
  marbella" 11 at 14.7. The title already matches; a section on what is under construction could answer
  the second. Wait for the H1 reading in January.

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

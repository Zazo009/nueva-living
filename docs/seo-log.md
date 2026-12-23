# SEO log

One entry per run, newest first. Not built into the site. Compare a change over the same
number of days before and after the date it was **merged**, not the date of the run.

## 2026-12-23, branch `seo/20261223` (awaiting the owner's review)

Still unmerged when this ran: `seo/20261209`, `seo/20261211`, `seo/20261214`, `seo/20261216`,
`seo/20261221`. Their pages were left alone, the English Benahavís guide among them (its title is in
`seo/20261216`). This file, `content/nueva-areas.json` (different lines), `scripts/build_dist.mjs`,
`scripts/build_footer_pages.mjs` and `content/sitemap-lastmod.json` need a small merge and a rebuild.

**Numbers, 25 Nov to 22 Dec 2026 against 28 Oct to 24 Nov (GA4):**

| | Now | Before |
| --- | --- | --- |
| Sessions | 303 | 398 |
| Direct sessions / key events | 92 / 5 | 122 / 12 |
| Organic Search sessions / key events | 76 / 2 | 84 / 6 |
| AI Assistant sessions / key events | 74 / 4 | 97 / 13 |
| Organic Social sessions / key events | 54 / 0 | 54 / 1 |
| Paid Social sessions | 0 | 35 |
| Key events, all | 11 | 36 |
| Google clicks / impressions / position | 66 / 9,865 / 34.7 | 92 / 8,685 / 29.6 |

All 596 queries and all 621 landing pages were read this time. Search Console had no clicks yet for
the last three days of the window. The new impressions are mostly at positions 40 to 60, which is
what pulls the average position down.

**Earlier changes.** `seo/20261218` merged 18 December: too early (property-estepona-pool-villas en
32 at 6.7, 1 click; property-altamira-hills-residences en 21 at 11.4, 0 clicks;
sv/area-nueva-andalucia 59 at 24.8, 0 clicks, baseline 35 at 23.0). `seo/20261207` merged 10 December,
under half of a 28-day window: nl/area-estepona 525 at 43.1 (530 at 43.5), nl/area-marbella 193 at
54.8 (242 at 52.8), nl/area-benahavis 177 at 28.1 (158 at 27.7), es/area-marbella 436 at 54.9 (378 at
55.6), es/area-estepona 236 at 52.1 (204 at 53.7), sv/area-casares 154 at 31.6 (138 at 30.0),
cortijo-blanco en 366 at 24.4, 1 click (324 at 25.1). Control nl/area-mijas-fuengirola 224 at 39.0
(244 at 41.3). No effect to see yet. Compare around 7 January.

**Changed:**

1. `area-benahavis`, the nine translations. The intro and an FAQ said two developments are on our
   list; the page features five. Both now name the five, with The Sky Marbella placed at the top of La
   Quinta. Swedish also gets a new title, description and a line in the La Quinta card, because the
   Swedish page takes the La Quinta and Los Arqueros queries: "fastigheter till salu i la quinta
   benahavis" 37 at 43.7, "nybyggnation fastigheter ..." 36 at 30.4, "villor ..." 31 at 37.1,
   "lägenheter ..." 25 at 45.6; Los Arqueros 37 between two queries. Baseline sv/area-benahavis 168 at
   38.5, 0 clicks (45 at 34.5 on 7 December). This page was in the H1 test from `seo/20261207`: once
   this is merged, read that test on the other three guides only.
2. `property-rio-real-townhouses`, title, ten languages: name, Marbella and the June 2026 starting
   price; the nine translations had led with a generic phrase ("Huis te koop in Marbella"). Baseline
   en 14 at 9.8, ar 6 at 9.3, 0 clicks; "townhouses for sale in río real" 4 at 13.5.
3. `guide-bank-guarantee-off-plan-spain`, title, en, es and sv: leads with the guarantee and what it
   covers. Baseline en 39 at 9.1, es 21 at 12.2, sv 12 at 10.8, 0 clicks. "aval bancario para compra
   vivienda" 4 at 38.8.

**Expect:** 1 is a position bet on queries at 30 to 45, slow and uncertain. 2 and 3 are
click-through tests on pages around position 10; one or two clicks in 28 days is still noise.

**Key events fell from 36 to 11**, in every channel, and GA showed none in the last seven days. The
event code did not change in a way that explains it, and `tools/forms/test_forms.mjs` on 70 pages
(130 lead forms, ten languages) had no failures. That test answers the endpoints locally and does not
check that GA receives the event, so one real enquiry followed in GA's real-time view is still needed.
GA also counts visits referred from 127.0.0.1:8432, a local preview: two in the last seven days.

**For the owner, not changed:** the English Benahavís guide still says "Two developments are on our
list" in the intro and in the last FAQ, and features five. Correct it once `seo/20261216` is merged.

**Ideas for later runs:**

- `/nl/` 566 at 64.7 and nl/developments 578 at 59.5 ("nieuwbouw andalusie" 178 at 54.5, "nieuwbouw
  costa del sol" 136 at 58.9): the largest Dutch demand, too deep for a title change.
- New Golden Mile in Swedish: "strand fastigheter till salu i new golden mile estepona" 65 at 35.8,
  "fastigheter ..." 57 at 32.4. Segment page, wait for `seo/20261211`.
- nl/new-build-villas-estepona 49 at 10.7, 0 clicks ("nieuwbouw villa estepona" 169 at 36.8). Same wait.
- "te koop cancelada" 27 at 31.7, nl/property-cancelada-park 31 at 34.5. The title already says it.
  Changing `seo.h1` / `h1Context` does nothing there: the v2 template prints the project name alone as
  H1. The place would have to go into the hero copy, or the template.
- no/property-san-pedro-ribera-residences 19 at 3.1, 0 clicks: the query is below the threshold.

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

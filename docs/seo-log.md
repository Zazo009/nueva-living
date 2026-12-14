# SEO log

One entry per run, newest first. Not built into the site. Compare a change over the same
number of days before and after the date it was **merged**, not the date of the run.

## 2026-12-14, branch `seo/20261214` (awaiting the owner's review)

Still unmerged when this ran: `seo/20261209` (Elviria Hills, es purchase-costs guide, sv San
Pedro) and `seo/20261211` (villa segment pages, Nueva Andalucia, Benalmadena). Their pages,
the segment pages and `content/nueva-areas.json` were left alone; their log entries live on
those branches, so this file will need a trivial merge.

**Numbers, 16 Nov to 13 Dec 2026 against 19 Oct to 15 Nov (GA4):**

| | Now | Before |
| --- | --- | --- |
| Sessions | 401 | 389 |
| Organic Search sessions | 92 | 112 |
| AI Assistant sessions | 95 | 81 |
| Key events, all / organic / AI | 28 / 5 / 8 | 24 / 4 / 12 |
| Google clicks / impressions / position (28 days) | 70 / 8,657 / 32.1 | 71 / 8,483 / 31.0 (9 Nov to 6 Dec) |

Paid Social went from 35 sessions to 0 and Organic Social from 44 to 72; neither is SEO.

**Earlier changes:** `seo/20261207` was merged on 10 December, so four days of a 28-day window
are after it: too early to judge. For the record, "villas for sale cortijo blanco" is 170 at
17.2 (162 at 18.6 before) and "property for sale cortijo blanco" 179 at 28.0 (182 at 30.7),
still 1 click. Area pages, now: es/area-marbella 458 at 54.8, es/area-estepona 219 at 52.3,
es/area-benahavis 131 at 45.2, area-casares 122 at 33.9, de/area-marbella 103 at 46.4; control
area-mijas-fuengirola 67 at 40.2. Compare again around 7 January. `seo/20261213` (schema, fact
block, llms.txt) was merged on 13 December: measure from mid-January.

**Changed:**

1. `property-bel-air-villa-collection`, all ten languages: title and meta description. The
   titles led with "Villas for sale in Estepona" and named Bel Air last; people search for the
   place: "bel air villas" 12 at 10.0, "new developments in bel air" 11 at 12.0, "belair villas"
   5 at 12.0, "villas en venta bel air" 5 at 17.2, "nuevas promociones bel air" 4 at 27.8,
   "villa belair" 4 at 23.3, 0 clicks on all. es page: 36 impressions at 16.1. Titles now open
   with villas in Bel Air and carry the starting price; descriptions open with "new
   development in Bel Air" in each language and give the record's figures (15 villas, 4
   bedrooms, 581 m², plots 986 to 1,172 m², private pool, from 2,400,000 + VAT). The delivery
   date (Q4 2026) was left out of the snippet on purpose: it is this month and the record has
   not been re-read against the developer since.
2. `property-tyrian`, all ten languages: title. The nine locales used the generated pattern
   ("Apartamentos y áticos en Estepona — Tyrian | Nueva Living"; Russian read "в районе
   Эстепона"), which says neither beachfront nor price. es: 29 impressions at 16.4 plus 4 on the
   URL without `.html`; "tyrian estepona precios" 4 at 18.8. Each overlay now has its own title
   with Tyrian, Estepona, beachfront and the starting price.

**What to measure (28 days before and after the merge date):** clicks and CTR for the Bel Air
queries above and for en, es property-bel-air-villa-collection; es/property-tyrian CTR. Small
numbers: a few clicks either way is noise.

**Ideas for later runs:**

- "nowe osiedla w marbelli" 14 at 15.7 and "osiedla w budowie marbella" 13 at 15.9: the pl
  area-marbella title already says "Nowe osiedla w Marbelli" and its H1 changed on 10 December.
  Wait.
- "real estate agent aloha park" 10 at 2.0 and "mäklare aloha park" 22 at 3.5, 0 clicks: resale
  agent intent, not ours. Leave.
- "ready to move in penthouses estepona" 18 at 8.2: segment page, touched by `seo/20261211`.
- GA4 table search could not be driven by URL this run, so per-page numbers for languages other
  than es are incomplete; the query report covered all 554 queries.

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

# SEO log

One entry per run, newest first. Not built into the site. Compare a change over the same
number of days before and after the date it was **merged**, not the date of the run.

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

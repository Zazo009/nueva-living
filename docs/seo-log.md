# SEO log

One entry per run, newest first. Not built into the site. Compare a change over the same
number of days before and after the date it was **merged**, not the date of the run.

## 2026-12-09, branch `seo/20261209` (awaiting the owner's review)

Built on `origin/main`. `seo/20261207` is still unmerged, so its pages (the Estepona, Marbella,
Benahavís and Casares area guides, `area-mijas-fuengirola` as its control, and Cortijo Blanco)
were left alone. That entry is copied below so the log stays whole whichever branch merges first.

**Earlier changes:** none merged yet, so nothing to compare.

**Site, 11 Nov to 8 Dec 2026 against 14 Oct to 10 Nov (GA4):**

| | Now | Before |
| --- | --- | --- |
| Sessions | 390 | 452 |
| Organic Search sessions / key events | 88 / 3 | 137 / 7 |
| AI Assistant sessions / key events | 104 / 12 | 74 / 9 |
| Direct sessions / key events | 139 / 13 | 134 / 6 |
| Paid Social sessions | 0 | 35 |
| Google clicks (Search Console, 28 days) | 74 | 86 |
| Google impressions | 8,540 | 8,640 |
| Average position | 31.6 | 27.2 |

AI Assistant is now the largest source of key events after Direct and the second-largest channel.
The landing-page split by AI source could not be read this run (Chrome kept dropping the
connection).

**Changed (pages already on Google's first page with CTR near 1%):**

1. `property-elviria-hills-residences`, all ten languages: the title leads with the name and the
   starting price from the record (€690,000 before VAT, May 2026 price release). English meta
   description rewritten (adds "plus VAT", delivery Q1 2029). Baseline: 96 impressions at
   position 7.1, 1 click, all languages together (en 67 at 14.4, es 55 at 19.8). The queries are
   below Search Console's privacy threshold, so the title is aimed at clicks, not at a query.
2. `es/guide-purchase-costs-andalucia`, title only: "Impuestos y gastos de obra nueva en
   Andalucía" became "Obra nueva en Andalucía: IVA 10% y AJD 1,2%", so the answer is
   in the result. Baseline: 71 impressions at 6.7, 1 click. Other languages unchanged.
3. `sv/area-san-pedro-alcantara`, title and description: the Swedish queries are "villor /
   fastigheter / lägenheter / radhus till salu i San Pedro de Alcántara" (33, 26, 16, 7
   impressions at 40-51), and the old title had no "till salu i" (now "Bostäder till salu i San Pedro de Alcántara"; "nyproduktion" stays in the description, the 62-character audit limit leaves no room for both). Baseline: 131 impressions at
   45.4, 0 clicks (200 at 42.4 the 28 days before). H1 unchanged, so it does not overlap the
   H1 test in `seo/20261207`.

**Expect:** clicks on 1 and 2 within 2-4 weeks if CTR moves (on volumes this small, one or two
clicks is noise; judge after 28 days). 3 is a position bet: slower and less certain.

**Ideas for later runs:**

- `new-build-villas-costa-del-sol`: 262 impressions at about 25 ("new built villa costa del sol"
  106 at 19.9, "new villa in costa del sol" 51 at 24.6). Up from 64 impressions the 28 days
  before. The title already matches; it needs a page-one push (internal links from area
  guides), not a rewrite.
- `new-build-homes-new-golden-mile`: 213 impressions, all at positions 40-75, including Swedish
  queries landing on the English page. Too deep for a title change.
- `nl/developments`: 399 impressions at 56 ("nieuwbouw costa del sol" 133 at 58).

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

# SEO log

One entry per run, newest first. Not built into the site. Compare a change over the same
number of days before and after the date it was **merged**, not the date of the run.

## 2026-12-11, branch `seo/20261211` (awaiting the owner's review)

Built on `origin/main`. `seo/20261209` is still unmerged; its pages (Elviria Hills, the Spanish
purchase-costs guide, Swedish San Pedro) were left alone. Both branches add an entry here and
touch `content/sitemap-lastmod.json`, so the second one merged needs both log entries kept and a
rebuild.

**Earlier changes:** `seo/20261207` was merged on 10 December 2026, one day before this run.
Nothing can be measured yet; compare from about 7 January 2027.

**Site, 13 Nov to 10 Dec 2026 (GA4):** 405 sessions, 27 key events. Direct 144 / 12, AI Assistant
104 / 9, Organic Search 95 / 4, Organic Social 56 / 1. Google: 66 clicks, 8,545 impressions,
average position 32.0. The preceding 28 days were not read (Chrome kept dropping the connection);
use the comparison in the `seo/20261209` entry.

**Changed:**

1. `new-build-villas-costa-del-sol`, ten languages: the cost FAQ now states the lowest price per
   place, computed from the records at build time; the Benahavis card names Tierra Viva; the
   developments page links to it. Baseline (English): 253 + 26 impressions at 25.3 / 34.2, 0 clicks.
   "new built villa costa costa del sol" 115 at 20.0, "building villa in costa del sol" 108 at 33.8,
   "new villa in costa del sol" 73 at 36.3, "nieuwbouw villa costa del sol" 144 at 52.9.
2. `es/area-nueva-andalucia`: title, description, H1. Baseline 57 at 8.6, 0 clicks.
3. `nl/area-nueva-andalucia`: title, description, H1. Baseline 74 at 31.7, 0 clicks.
4. `sv/area-benalmadena`: description and H1. Baseline 46 at 18.9, 1 click; "nyproduktion
   benalmadena" 21 at 15.5, "nyproduktion till salu benalmadena" 21 at 26.5.

Also fixed: the figures panel and guide cards on the segment pages printed prices in English
grouping in all nine translations.

**Expect:** 2 is a click-through test (28 days, small numbers). 1, 3 and 4 are position bets.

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

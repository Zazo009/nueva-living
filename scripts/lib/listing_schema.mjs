// Structured data for a project page: where it is, when it was listed, and each home for sale.
//
// Until December 2026 the Product said `brand: Nueva Living`, which tells a machine that Nueva
// Living builds the homes -- it does not, and the developer's name is not public either, so the
// Product now carries no brand at all. It also said `areaServed`, which schema.org does not define
// on a Product; the town is a Place with an address on the listing instead.
//
// Every value comes from the record. A unit's floor size, bedroom count and price are read from
// its row in availability.units, the price list the page prints, and a value the row does not give
// is left out rather than guessed.
import { measuresOf } from './card_facts.mjs';
import { projectAreaRule } from './project_area.mjs';

const unaccented = (value) => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// The municipality, which is what an address's locality is. The area guides are grouped by
// buyer's area, not by town hall: Nueva Andalucía, San Pedro and Elviria are all in the
// municipality of Marbella, and the "Mijas & Fuengirola" guide covers two. Where the record does
// not say which town (El Higuerón straddles Fuengirola and Benalmádena), no locality is given.
const AREA_TOWN = {
  nuevaAndalucia: 'Marbella',
  sanPedroAlcantara: 'Marbella',
  marbellaEast: 'Marbella',
  benahavis: 'Benahavís',
  estepona: 'Estepona',
  benalmadena: 'Benalmádena',
  torremolinos: 'Torremolinos',
  casares: 'Casares'
};

export function projectTown(project) {
  const text = unaccented(`${project?.hero?.location || ''} ${project?.schema?.areaServed || ''}`);
  const rule = projectAreaRule(project);
  if (AREA_TOWN[rule.key]) return AREA_TOWN[rule.key];
  if (rule.key === 'mijasFuengirola') {
    const mijas = text.includes('mijas');
    const fuengirola = text.includes('fuengirola');
    if (text.includes('benalmad')) return null;
    if (mijas && !fuengirola) return 'Mijas';
    if (fuengirola && !mijas) return 'Fuengirola';
    return null;
  }
  // The default rule catches everything the others do not; only call it Marbella when it says so.
  return /marbella|golden mile/.test(text) ? 'Marbella' : null;
}

export function placeNode(project, sourceProject, schemaUrl) {
  const town = projectTown(sourceProject);
  return {
    '@type': 'Place',
    '@id': `${schemaUrl}#place`,
    name: String(project.hero?.location || sourceProject.hero?.location || town || '').trim(),
    address: {
      '@type': 'PostalAddress',
      ...(town ? { addressLocality: town } : {}),
      addressRegion: 'Málaga',
      addressCountry: 'ES'
    }
  };
}

const priceOf = (text) => {
  if (!/EUR|€/.test(String(text ?? ''))) return NaN;
  const m = String(text).replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  return m ? parseFloat(m[0]) : NaN;
};

const bedroomsOf = (text) => {
  const raw = String(text ?? '');
  if (/studio/i.test(raw)) return 0;
  // "2-3 bedrooms" and "2½ bedrooms" are not one count; leave them out.
  if (/\d\s*[-–]\s*\d|½/.test(raw)) return null;
  const m = raw.match(/(?:^|[\s·])(\d+)\s*bed/i) || raw.match(/^\s*(\d+)\s*$/);
  return m ? Number(m[1]) : null;
};

// Built area where the row gives it, the interior area where it gives only that, and so on: the
// measure is named in `description` so the figure is never read as the other one.
const SIZE_PREFERENCE = [['built', 'built area'], ['total', 'total area'], ['interior', 'interior area'], ['size', 'floor area']];

function floorSizeOf(text) {
  if (!text) return null;
  const measures = measuresOf(text);
  for (const [basis, description] of SIZE_PREFERENCE) {
    if (measures[basis]) return { '@type': 'QuantitativeValue', value: measures[basis], unitCode: 'MTK', unitText: 'm²', description };
  }
  return null;
}

const HOUSE = /\b(villa|house|townhouse|semi-detached|detached|bungalow)/i;
const FLAT = /\b(apartment|penthouse|duplex|flat|studio|loft)/i;

function accommodationType(unit, sourceProject) {
  const own = `${unit.type || ''} ${unit.floor || ''}`;
  if (HOUSE.test(own)) return 'SingleFamilyResidence';
  if (FLAT.test(own)) return 'Apartment';
  const types = (sourceProject.crm?.propertyTypes || []).map(String);
  if (types.length && types.every((t) => HOUSE.test(t))) return 'SingleFamilyResidence';
  if (types.length && types.every((t) => FLAT.test(t))) return 'Apartment';
  return 'Accommodation';
}

// One Offer per home on the price list that is still for sale and states a price in euros.
export function unitOffers(project, sourceProject, schemaUrl) {
  const src = sourceProject.availability?.units || [];
  const name = sourceProject.shortName || sourceProject.name;
  return src
    .filter((unit) => unit && unit.status !== 'sold' && unit.status !== 'sold_by_us')
    .map((unit) => {
      const price = priceOf(unit.price);
      if (!Number.isFinite(price) || price <= 0) return null;
      const beds = bedroomsOf(unit.bedrooms);
      const floorSize = floorSizeOf(unit.size);
      const home = {
        '@type': accommodationType(unit, sourceProject),
        name: `${name}, ${unit.reference}`,
        ...(beds !== null ? { numberOfBedrooms: beds } : {}),
        ...(floorSize ? { floorSize } : {}),
        containedInPlace: { '@id': `${schemaUrl}#place` }
      };
      return {
        '@type': 'Offer',
        sku: String(unit.reference),
        price,
        priceCurrency: 'EUR',
        ...(/\+\s*(VAT|IVA)\b/i.test(unit.price)
          ? { priceSpecification: { '@type': 'PriceSpecification', price, priceCurrency: 'EUR', valueAddedTaxIncluded: false } }
          : {}),
        availability: 'https://schema.org/InStock',
        url: `${schemaUrl}#availability`,
        itemOffered: home
      };
    })
    .filter(Boolean);
}

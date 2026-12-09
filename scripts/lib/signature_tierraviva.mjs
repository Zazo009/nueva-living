// The "tierraviva" layout of the signature template.
//
// For Tierra Viva, whose brochure describes the design as inspired by Automobili
// Lamborghini. Near-black, one hard yellow, wide heavy capitals, and everything cut
// on the same diagonal: the hero, the four villa panels, the buttons. No logo or
// emblem is drawn; the hexagon, the edge and the Y are plain geometry.
//
// The page turns on two controls. The four stones open one villa type at a time,
// with its figures, rooms and plans. The masterplan lights up the plots of a type.
// Without script every villa type is on the page, one after the other.
//
// What it reads, beyond the standard record: signature.* (see tools/import/k_tierra_viva.py)
// and availability.units, whose order signature.available.views follows.

// Where each plot number is printed on masterplan.jpg, in per cent of its width and height.
// Tied to that crop: replace the image and these have to be read again.
const PLOT_AT = {
  22: [37.6, 42.6], 23: [35.3, 34.1], 24: [33.6, 26.4], 25: [42.0, 25.9], 26: [40.0, 19.1], 27: [47.3, 50.7],
  28: [45.9, 36.6], 29: [49.5, 30.0], 30: [50.8, 23.5], 31: [49.2, 15.9], 32: [53.8, 67.9], 33: [57.8, 60.8],
  34: [58.2, 53.6], 35: [58.2, 47.3], 36: [53.8, 39.3], 37: [59.3, 37.4], 38: [59.2, 30.9], 39: [59.9, 25.2],
  40: [59.8, 19.1], 41: [58.2, 12.7], 42: [65.6, 69.7], 43: [67.6, 61.4], 44: [68.3, 53.6], 45: [69.1, 46.6],
  46: [68.6, 40.2], 47: [68.4, 32.5], 48: [68.5, 24.6], 49: [68.4, 16.4], 50: [66.4, 8.8]
};

const SHAPES = {
  edge: '<path d="M4 44 60 14 60 22 18 50Z"/>',
  hex: '<path d="M32 6 55 19 55 45 32 58 9 45 9 19Z"/>',
  y: '<path d="M10 8 32 30 54 8M32 30 32 58"/>'
};

export function renderTierraVivaMain({ project, locale, faqs, projectMedia, helpers }) {
  const {
    esc, t, pictureTag, actionLink, ghostAction, whatsappHref, renderLocationCard, renderEnquiryForm,
    liveLocationMap, responsiveThumb, localizedUnitBedrooms, localizedUnitPrice
  } = helpers;
  const s = project.signature;
  const media = project.media?.items || [];
  const figure = (name, sizes = '(max-width: 900px) 100vw, 50vw') => {
    const image = media.find((item) => item.src.includes(`/${name}.`));
    return image ? pictureTag(image, '', 'lazy', { sizes }) : '';
  };
  const enquireLabel = project.enquiry.headlineHtml.replace(/<[^>]+>/g, '');
  const chapterIds = ['idea', 'villas', 'clubhouse', 'masterplan', 'available', 'setting', 'enquire'];
  const head = (block) => `<header class="tv-head" data-tv-in>
          <p class="tv-kicker">${esc(block.kicker)}</p>
          <h2>${block.headlineHtml}</h2>
          ${block.copy ? `<p class="tv-copy">${esc(block.copy)}</p>` : ''}
        </header>`;
  const pairs = (list) => list.map(([value, label]) => `<li><strong>${esc(value)}</strong><span>${esc(label)}</span></li>`).join('');

  // ---- The developer's film, when the project has one ------------------------------
  const film = project.media?.video;
  const filmSection = film?.desktopSrc && s.film ? `
    <section class="tv-section tv-film" id="film">
      <div class="tv-wrap">
        ${head(s.film)}
        <figure class="tv-film-frame" data-tv-in>
          <video controls playsinline preload="none" poster="${esc(film.poster || '')}" aria-label="${esc(film.alt || film.title || '')}">
            ${film.mobileSrc ? `<source src="${esc(film.mobileSrc)}" type="video/mp4" media="(max-width: 700px)">` : ''}
            <source src="${esc(film.desktopSrc)}" type="video/mp4">
          </video>
          <figcaption><strong>${esc(film.title || '')}</strong><span>${esc(film.caption || '')}</span></figcaption>
        </figure>
      </div>
    </section>
` : '';

  // ---- The four stones ------------------------------------------------------------
  const houses = s.houses.items;
  const stones = houses.map((house, index) => `<button type="button" class="tv-stone${index ? '' : ' is-active'}" data-tv-stone="${esc(house.id)}" aria-pressed="${index ? 'false' : 'true'}" aria-controls="villa-${esc(house.id)}">
            <span class="tv-stone-img">${figure(house.hero, '(max-width: 760px) 50vw, 40vw')}</span>
            <span class="tv-stone-name">${esc(house.name)}</span>
          </button>`).join('\n          ');
  const sheets = houses.map((house, index) => `<article class="tv-sheet${index ? '' : ' is-active'}" id="villa-${esc(house.id)}" data-tv-sheet="${esc(house.id)}">
          <div class="tv-sheet-top">
            <div>
              <h3>${esc(house.name)}</h3>
              <p class="tv-copy">${esc(house.text)}</p>
              <p class="tv-sheet-price">${esc(house.price)}</p>
            </div>
            <ul class="tv-figures">${pairs(house.facts)}</ul>
          </div>
          <div class="tv-sheet-rooms">${house.images.map((name) => `<figure>${figure(name)}</figure>`).join('')}</div>
          <div class="tv-plans">${house.plans.map((plan) => `<figure>
            <a href="${esc(plan.src)}" target="_blank" rel="noopener" aria-label="${esc(plan.alt)}">${responsiveThumb(plan.src, plan.alt)}</a>
            <figcaption>${esc(plan.label)}</figcaption>
          </figure>`).join('')}</div>
        </article>`).join('\n        ');

  // ---- The masterplan ---------------------------------------------------------------
  const legend = houses.map((house) => `<button type="button" class="tv-type" data-tv-type="${esc(house.id)}" aria-pressed="false"><b>${esc(house.name)}</b><span dir="ltr">${house.plots.map((plot) => `P${plot}`).join(' ')}</span></button>`).join('');
  const marks = houses.flatMap((house) => house.plots.map((plot) => `<i data-tv-plot="${esc(house.id)}" style="left:${PLOT_AT[plot][0]}%;top:${PLOT_AT[plot][1]}%"></i>`)).join('');

  // ---- What can be bought -------------------------------------------------------------
  const a = s.available;
  const typeOf = (reference) => (reference.includes('-ZF-') ? 'Zafiro' : 'Esmeralda');
  const areaText = (value) => value.replace('m²', { ru: 'м²', ar: 'م²' }[locale] || 'm²');
  const areaNumber = (value) => {
    if (locale === 'en' || locale === 'ar') return value;
    const group = ['es', 'de', 'nl'].includes(locale) ? '.' : ' ';
    return value.replace(/[.,]/g, (mark) => (mark === ',' ? group : ','));
  };
  const villaRows = (project.availability.units || []).map((unit, index) => `<li class="tv-lot" data-tv-in>
            <p class="tv-lot-ref" dir="ltr">${esc(unit.reference)}</p>
            <h3>${typeOf(unit.reference)}</h3>
            <p class="tv-lot-spec">${esc(localizedUnitBedrooms(unit.bedrooms, locale))}<br>${esc(a.areaLabel)}: ${esc(areaText(areaNumber(unit.size)))}<br>${esc(a.views[index] || '')}</p>
            <p class="tv-lot-price">${esc(localizedUnitPrice(unit.price, locale))}</p>
          </li>`).join('\n          ');
  const plotRows = a.plots.map((plot) => `<li><span class="tv-lot-ref" dir="ltr">${esc(plot.reference)}</span><span>${esc(a.plotLabel)} · ${esc(plot.view)}</span><span>${esc(a.plotAreaLabel)}: ${esc(a.onRequest)}</span><strong>${esc(plot.price)}</strong></li>`).join('\n          ');

  return `
    <section class="tv-hero" id="top">
      <div class="tv-hero-media">${pictureTag(project.images.hero, 'tv-hero-img', '', { priority: true, sizes: '100vw' })}</div>
      <div class="tv-wrap tv-hero-inner">
        <p class="tv-eyebrow">${esc(project.hero.eyebrow)} <b aria-hidden="true">//</b> ${esc(project.hero.location)}</p>
        <h1 dir="ltr">${esc(project.name)}</h1>
        <p class="tv-tagline">${esc(s.tagline)}</p>
        <p class="tv-lead">${esc(s.lead)}</p>
        <div class="tv-actions">${actionLink(enquireLabel, '#enquire')}${ghostAction(s.available.kicker, '#available')}</div>
      </div>
    </section>
    <ul class="tv-wrap tv-hero-facts" aria-label="${esc(t('aria.projectKeyFacts', locale))}">${pairs(s.heroFacts)}</ul>

    <nav class="tv-bar" aria-label="${esc(t('aria.projectSections', locale))}">
      <div class="tv-wrap tv-bar-links">
        ${s.chapters.map((label, index) => `<a href="#${chapterIds[index]}" data-chapter="${chapterIds[index]}">${esc(label)}</a>`).join('\n        ')}
      </div>
      <span class="tv-progress" data-tv-progress aria-hidden="true"></span>
    </nav>

    <section class="tv-idea" id="idea">
      <div class="tv-idea-skin" aria-hidden="true">${pictureTag({ src: 'assets/liora/projects/tierra-viva/media/bodywork-in-yellow.jpg', alt: '', width: 1916, height: 1077 }, '', 'lazy', { sizes: '100vw' })}</div>
      <div class="tv-wrap tv-idea-grid">
        ${head({ kicker: s.idea.kicker, headlineHtml: s.idea.headlineHtml })}
        <div class="tv-idea-copy" data-tv-in>${s.idea.copy.map((text) => `<p>${esc(text)}</p>`).join('')}</div>
      </div>
    </section>
    <section class="tv-section tv-marks-sec">
      <div class="tv-wrap tv-marks">
        ${s.idea.marks.map((mark) => `<article class="tv-mark" data-tv-in>
          <div class="tv-mark-img">${figure(mark.image, '(max-width: 900px) 100vw, 33vw')}</div>
          <svg viewBox="0 0 64 64" aria-hidden="true">${SHAPES[mark.shape]}</svg>
          <h3>${esc(mark.title)}</h3><p>${esc(mark.text)}</p>
        </article>`).join('\n        ')}
      </div>
    </section>

${filmSection}
    <section class="tv-section tv-houses" id="villas">
      <div class="tv-wrap">
        ${head(s.houses)}
        <div class="tv-stones" data-tv-in>
          ${stones}
        </div>
        ${sheets}
        <p class="tv-note">${esc(s.houses.note)}</p>
      </div>
    </section>

    <section class="tv-club" id="clubhouse">
      <div class="tv-club-hero">${figure(s.club.image, '100vw')}</div>
      <div class="tv-wrap tv-club-grid">
        ${head(s.club)}
        <ol class="tv-levels" data-tv-in>${s.club.levels.map(([level, text]) => `<li><b>${esc(level)}</b><div><span>${esc(s.club.levelLabel)} ${esc(level)}</span><p>${esc(text)}</p></div></li>`).join('')}</ol>
      </div>
      <div class="tv-wrap">
        <div class="tv-club-images">${s.club.images.map((name) => `<figure data-tv-in>${figure(name)}</figure>`).join('')}</div>
        <p class="tv-note">${esc(s.club.note)}</p>
      </div>
    </section>

    <section class="tv-section tv-estate" id="masterplan">
      <div class="tv-wrap tv-estate-grid">
        <div>
          ${head(s.estate)}
          <div class="tv-types">${legend}</div>
          <p class="tv-note">${esc(s.estate.note)}</p>
        </div>
        <div class="tv-map-plan" dir="ltr" data-tv-in>${figure(s.estate.image, '(max-width: 900px) 100vw, 60vw')}<div aria-hidden="true">${marks}</div></div>
      </div>
    </section>

    <section class="tv-section tv-available" id="available">
      <div class="tv-wrap">
        ${head(a)}
        <ul class="tv-lots">
          ${villaRows}
        </ul>
        <ul class="tv-plots">
          ${plotRows}
        </ul>
        ${a.notes.map((note) => `<p class="tv-note">${esc(note)}</p>`).join('\n        ')}
        <div class="tv-actions">${actionLink(t('cta.requestProjectMaterial', locale), '#enquire')}${ghostAction(t('cta.speakWithAdvisor', locale), whatsappHref(project))}</div>
      </div>
    </section>

    <section class="tv-section tv-spec">
      <div class="tv-wrap tv-two">
        ${head(s.spec)}
        <div data-tv-in><ul class="tv-spec-list">${s.spec.items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul><p class="tv-note">${esc(s.spec.note)}</p></div>
      </div>
    </section>

    <section class="tv-section tv-setting" id="setting">
      <div class="tv-wrap tv-two">
        ${head({ kicker: s.setting.kicker, headlineHtml: project.location.headlineHtml, copy: project.location.copy })}
        <ul class="tv-distances" data-tv-in>${project.location.distances.map(([label, value]) => `<li><span>${esc(label)}</span><strong>${esc(value)}</strong></li>`).join('')}</ul>
      </div>
      <div class="tv-wrap tv-map">${liveLocationMap ? renderLocationCard(project, locale) : ''}</div>
      <div class="tv-aerial">${figure(s.setting.image, '100vw')}</div>
    </section>

    ${projectMedia.section ? `<div class="tv-gallery">${projectMedia.section}</div>` : ''}

    <section class="tv-section tv-faq" id="faq">
      <div class="tv-wrap tv-two">
        ${head({ kicker: t('section.faq', locale), headlineHtml: t('faq.headlineHtml', locale) })}
        <div class="faq-list">
          ${faqs.map(([question, answer], index) => `<details class="faq-item"${index === 0 ? ' open' : ''}>
            <summary>${esc(question)}<span class="faq-toggle-icon" aria-hidden="true"></span></summary>
            <p>${esc(answer)}</p>
          </details>`).join('\n          ')}
        </div>
      </div>
    </section>

    <section class="tv-section tv-enquire" id="enquire">
      <div class="tv-wrap tv-two">
        <div>
          ${head({ kicker: t('section.enquireLabel', locale), headlineHtml: project.enquiry.headlineHtml, copy: project.enquiry.copy })}
          <div class="tv-actions">${ghostAction(t('cta.speakWithAdvisor', locale), whatsappHref(project))}</div>
        </div>
        <div class="tv-form">${renderEnquiryForm(project, locale)}</div>
      </div>
    </section>

    <section class="tv-fine"><div class="tv-wrap">${s.disclaimer.map((text) => `<p>${esc(text)}</p>`).join('')}</div></section>
`;
}

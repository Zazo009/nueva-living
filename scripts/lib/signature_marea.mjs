// The "marea" layout of the signature template.
//
// For Marea, interiors by Missoni, beside Finca Cortesín. The page is woven: a band of
// zigzag threads (plain lines drawn here, not the house's textile or logo) runs between
// the chapters, the rooms are chosen by their colours, and the four photographs taken
// from the site stand side by side as one horizon. The homes are found on the building
// itself: blocks C and D, floor by floor, from the outlines in the developer's key plans
// (marea_key_plan.json), with the priced homes lit.
//
// What it reads, beyond the standard record:
//   signature.*             copy that only this layout has
//   signature.homes.items   type, view and areas, in the same order as availability.units
//   availability.units      the priced homes; their reference is the key into the plan

import fs from 'node:fs';

const keyPlan = JSON.parse(fs.readFileSync(new URL('./marea_key_plan.json', import.meta.url), 'utf8'));
const readMark = (name, className) => fs.readFileSync(new URL(`../../assets/liora/signature-logos/${name}.svg`, import.meta.url), 'utf8')
  .trim()
  .replace('<svg ', `<svg class="${className}" aria-hidden="true" focusable="false" `);
const mareaMark = readMark('marea-mark', 'ma-mark');

const THREADS = ['#27347b', '#1f9fb0', '#e8a23d', '#e2664b', '#4f8a63', '#f0c9a4', '#7a4f86'];

// One repeat is 48 wide; the pattern tiles it, so the band fits any width without stretching.
const weave = (id, className = '') => `<svg class="ma-weave ${className}" aria-hidden="true" focusable="false" width="100%" height="64"><defs><pattern id="ma-w-${id}" width="48" height="64" patternUnits="userSpaceOnUse">${THREADS
  .map((colour, index) => `<path d="M-2 ${index * 8 - 5}L24 ${index * 8 + 13}L50 ${index * 8 - 5}" fill="none" stroke="${colour}" stroke-width="5"/>`).join('')}</pattern></defs><rect width="100%" height="64" fill="url(#ma-w-${id})"/></svg>`;

const CHAPTERS = ['horizon', 'interiors', 'homes', 'gardens', 'setting', 'enquire'];
const homeId = (reference) => `home-${String(reference).toLowerCase()}`;

export function renderMareaMain({ project, sourceProject, locale, faqs, projectMedia, helpers }) {
  const {
    esc, t, pictureTag, actionLink, ghostAction, whatsappHref,
    renderLocationCard, renderEnquiryForm, liveLocationMap, responsiveThumb
  } = helpers;
  const s = project.signature || {};
  const figure = (name, sizes = '(max-width: 900px) 100vw, 50vw') => {
    const image = (project.media?.items || []).find((item) => item.src.includes(`/${name}.`));
    return image ? pictureTag(image, '', 'lazy', { sizes }) : '';
  };
  const enquireLabel = project.enquiry.headlineHtml.replace(/<[^>]+>/g, '');
  const chapters = CHAPTERS.map((id, index) => [id, s.chapters?.[index] || '']);
  const kicker = (index) => `<p class="ma-kicker" data-ma-in>${esc(chapters[index][1])}</p>`;
  const head = (index, headlineHtml, copy) => `<div class="ma-head">
          ${kicker(index)}
          <h2 data-ma-in>${headlineHtml}</h2>
          ${copy ? `<p data-ma-in>${esc(copy)}</p>` : ''}
        </div>`;

  // ---- The horizon: four photographs side by side --------------------------------
  const views = (s.views?.items || []).map((view) => `<figure class="ma-view">${figure(view.image, '(max-width: 720px) 60vw, 25vw')}<figcaption>${esc(view.label)}</figcaption></figure>`).join('');

  // ---- The rooms, chosen by their threads ----------------------------------------
  const rooms = s.interiors?.rooms || [];
  const thread = (colours = []) => `<svg viewBox="0 0 96 ${colours.length * 8 + 14}" aria-hidden="true" focusable="false">${colours
    .map((colour, index) => `<path d="M0 ${index * 8 + 16}L12 ${index * 8 + 5}L36 ${index * 8 + 27}L60 ${index * 8 + 5}L84 ${index * 8 + 27}L96 ${index * 8 + 16}" fill="none" stroke="${esc(colour)}" stroke-width="5"/>`).join('')}</svg>`;
  const roomStage = rooms.map((room, index) => `<figure class="ma-room${index === 0 ? ' is-active' : ''}" data-ma-room="${index}">${figure(room.image, '(max-width: 900px) 100vw, 1240px')}<figcaption>${esc(room.title)}</figcaption></figure>`).join('\n          ');
  const roomTabs = rooms.map((room, index) => `<button type="button" class="ma-thread" data-ma-thread="${index}" aria-pressed="${index === 0 ? 'true' : 'false'}">${thread(room.colours)}<span>${esc(room.title)}</span></button>`).join('\n          ');
  const finishes = (project.architecture?.highlights || []).map((text) => `<li data-ma-in>${esc(text)}</li>`).join('');

  // ---- The homes, on the building --------------------------------------------------
  const homes = s.homes || {};
  const units = project.availability?.units || [];
  const sourceUnits = sourceProject.availability?.units || [];
  const listed = new Map(sourceUnits.map((unit, index) => [unit.reference, index]));
  const floorPlan = (level) => {
    const shapes = Object.entries(keyPlan.units).filter(([, home]) => home.floor === level).map(([reference, home]) => {
      if (!listed.has(reference)) return `<path class="ma-off" d="${home.d}"/>`;
      const unit = units[listed.get(reference)];
      return `<a href="#${homeId(reference)}" data-ma-home="${homeId(reference)}" aria-label="${esc(`${reference}, ${unit.bedrooms}, ${unit.price}`)}"><path class="ma-on" data-beds="${home.type[0]}" d="${home.d}"/><text x="${home.x}" y="${home.y}">${esc(reference.split('-')[1])}</text></a>`;
    }).join('');
    const core = (keyPlan.core[level] || []).map((d) => `<path class="ma-core" d="${d}"/>`).join('');
    return `<figure class="ma-floor"><figcaption>${esc(homes.floors?.[level] || '')}</figcaption><svg viewBox="0 0 415 145" role="group" aria-label="${esc(homes.floors?.[level] || '')}">${core}${shapes}</svg></figure>`;
  };
  const homeRow = (unit, index) => {
    const extra = homes.items?.[index] || {};
    const planAlt = t('availability.floorplanOf', locale, { reference: unit.reference });
    const rows = [[homes.type, extra.type], [homes.view, extra.view], [homes.interior, extra.interior], [homes.terrace, extra.terrace], [homes.parking, extra.parking]];
    return `<details class="ma-home" id="${homeId(sourceUnits[index].reference)}" data-beds="${esc(String(extra.type || '')[0] || '')}">
            <summary><b dir="ltr">${esc(unit.reference)}</b><span>${esc(unit.bedrooms)}<small>${esc(unit.floor)} · ${esc(unit.size)}</small></span><strong>${esc(unit.price)}</strong></summary>
            <div class="ma-home-body">
              <dl>${rows.filter(([label, value]) => label && value).map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
              ${unit.floorplan ? `<a class="ma-home-plan" href="${esc(unit.floorplan)}" target="_blank" rel="noopener" aria-label="${esc(planAlt)}">${responsiveThumb(unit.floorplan, planAlt)}</a>` : ''}
            </div>
          </details>`;
  };

  // ---- The developer's film, when the project has one ------------------------------
  const film = project.media?.video;
  const filmSection = film?.desktopSrc && s.film ? `
    <section class="ma-section ma-film" id="film">
      <div class="ma-wrap">
        <div class="ma-head">
          <p class="ma-kicker" data-ma-in>${esc(s.film.kicker || '')}</p>
          <h2 data-ma-in>${s.film.headlineHtml || ''}</h2>
          ${s.film.copy ? `<p data-ma-in>${esc(s.film.copy)}</p>` : ''}
        </div>
        <figure class="ma-film-frame" data-ma-in>
          <video controls playsinline preload="none" poster="${esc(film.poster || '')}" aria-label="${esc(film.alt || film.title || '')}">
            ${film.mobileSrc ? `<source src="${esc(film.mobileSrc)}" type="video/mp4" media="(max-width: 700px)">` : ''}
            <source src="${esc(film.desktopSrc)}" type="video/mp4">
          </video>
          <figcaption><strong>${esc(film.title || '')}</strong><span>${esc(film.caption || '')}</span></figcaption>
        </figure>
      </div>
    </section>
` : '';

  const panels = (project.lifestyle?.panels || []).map(([title, text], index) => `<li data-ma-in><i aria-hidden="true">${index + 1}</i><div><h3>${esc(title)}</h3><p>${esc(text)}</p></div></li>`).join('');
  const distances = (project.location?.distances || []).map(([label, value]) => `<li><span>${esc(label)}</span><strong>${esc(value)}</strong></li>`).join('');

  return `
    <section class="ma-hero" id="top">
      <div class="ma-hero-media">${pictureTag(project.images.hero, 'ma-hero-img', '', { priority: true, sizes: '100vw' })}</div>
      <div class="ma-wrap ma-hero-inner">
        <p class="ma-eyebrow">${esc(project.hero.eyebrow)} <span aria-hidden="true">·</span> ${esc(project.hero.location)}</p>
        <h1 class="ma-title"><span class="ma-sr">${esc(project.name)}</span>${mareaMark}</h1>
        <p class="ma-by">${esc(s.by || '')}</p>
      </div>
      ${weave('hero', 'ma-weave--hero')}
    </section>

    <section class="ma-intro">
      <div class="ma-wrap ma-intro-grid">
        <div>
          <p class="ma-lead">${esc(s.lead || project.description)}</p>
          <div class="ma-actions">${actionLink(enquireLabel, '#enquire')}${ghostAction(chapters[2][1], '#homes')}</div>
        </div>
        <ul class="ma-facts" aria-label="${esc(t('aria.projectKeyFacts', locale))}">
          ${(s.heroFacts || []).map(([value, label]) => `<li><strong>${esc(value)}</strong><span>${esc(label)}</span></li>`).join('\n          ')}
        </ul>
      </div>
    </section>

    <nav class="ma-bar" aria-label="${esc(t('aria.projectSections', locale))}">
      <div class="ma-wrap ma-bar-links">
        ${chapters.map(([id, label]) => `<a href="#${id}" data-chapter="${id}">${esc(label)}</a>`).join('\n        ')}
      </div>
    </nav>

    <section class="ma-section ma-horizon" id="horizon">
      <div class="ma-wrap ma-split">
        <div class="ma-head">${kicker(0)}<h2 data-ma-in>${project.overview.headlineHtml}</h2></div>
        <div class="ma-prose" data-ma-in>${(project.overview.copy || []).map((text) => `<p>${esc(text)}</p>`).join('')}</div>
      </div>
      <div class="ma-views">${views}</div>
      <p class="ma-wrap ma-note">${esc(s.views?.note || '')}</p>
    </section>

${filmSection}
    <section class="ma-section ma-interiors" id="interiors">
      <div class="ma-wrap">
        ${head(1, s.interiors?.headlineHtml || '', s.interiors?.copy)}
        <div class="ma-stage">
          ${roomStage}
        </div>
        <div class="ma-threads">
          ${roomTabs}
        </div>
        <div class="ma-split ma-built">
          <div class="ma-head"><h2 data-ma-in>${project.architecture.headlineHtml}</h2>${(project.architecture.copy || []).map((text) => `<p data-ma-in>${esc(text)}</p>`).join('')}</div>
          <ul class="ma-finishes">${finishes}</ul>
        </div>
      </div>
    </section>

    ${weave('homes')}
    <section class="ma-section ma-homes" id="homes">
      <div class="ma-wrap">
        ${head(2, project.availability.headlineHtml, project.availability.copy)}
        <div class="ma-finder">
          <div class="ma-building">
            ${[2, 1, 0].map(floorPlan).join('\n            ')}
            <p class="ma-legend"><span><i class="ma-dot"></i>${esc(homes.on || '')}</span><span><i class="ma-dot ma-dot--off"></i>${esc(homes.off || '')}</span></p>
          </div>
          <div class="ma-list">
          ${units.map(homeRow).join('\n          ')}
          </div>
        </div>
        <p class="ma-note">${esc(project.availability.phase || '')}. ${esc(project.availability.sourceNote || '')}</p>
        <div class="ma-actions">${actionLink(t('cta.requestProjectMaterial', locale), '#enquire')}${ghostAction(t('cta.speakWithAdvisor', locale), whatsappHref(project))}</div>
      </div>
    </section>

    <section class="ma-section ma-gardens" id="gardens">
      <figure class="ma-wide">${figure('pool-deck', '100vw')}</figure>
      <div class="ma-wrap">
        ${head(3, project.lifestyle.headlineHtml, project.lifestyle.copy)}
        <div class="ma-plan-grid">
          <figure class="ma-masterplan" data-ma-in>${figure('masterplan', '(max-width: 900px) 100vw, 60vw')}<figcaption>${esc(s.gardens?.note || '')}</figcaption></figure>
          <ol class="ma-amenities">${panels}</ol>
        </div>
        <div class="ma-trio">${['gym', 'garden-platforms', 'viewpoint-pergola-at-sunset'].map((name) => `<figure data-ma-in>${figure(name, '(max-width: 720px) 100vw, 33vw')}</figure>`).join('')}</div>
      </div>
    </section>

    <section class="ma-section ma-setting" id="setting">
      <div class="ma-wrap">
        <div class="ma-split">
          <div>
            ${head(4, project.location.headlineHtml, project.location.copy)}
            <figure class="ma-finca" data-ma-in>${figure('finca-cortesin-golf-course')}</figure>
          </div>
          <ul class="ma-distances">${distances}</ul>
        </div>
        ${liveLocationMap ? `<div class="ma-map">${renderLocationCard(project, locale)}</div>` : ''}
      </div>
    </section>

    ${projectMedia.section ? `<div class="ma-gallery">${projectMedia.section}</div>` : ''}

    <section class="ma-section ma-faq" id="faq">
      <div class="ma-wrap ma-split">
        <div class="ma-head"><p class="ma-kicker">${esc(t('section.faq', locale))}</p><h2>${t('faq.headlineHtml', locale)}</h2></div>
        <div class="faq-list">
          ${faqs.map(([question, answer], index) => `<details class="faq-item"${index === 0 ? ' open' : ''}>
            <summary>${esc(question)}<span class="faq-toggle-icon" aria-hidden="true"></span></summary>
            <p>${esc(answer)}</p>
          </details>`).join('\n          ')}
        </div>
      </div>
    </section>

    ${weave('enquire')}
    <section class="ma-section ma-enquire" id="enquire">
      <div class="ma-wrap ma-split">
        <div>
          ${head(5, project.enquiry.headlineHtml, project.enquiry.copy)}
          <p class="ma-actions">${ghostAction(t('cta.speakWithAdvisor', locale), whatsappHref(project))}</p>
        </div>
        <div class="ma-form">${renderEnquiryForm(project, locale)}</div>
      </div>
    </section>

    <section class="ma-fine">
      <div class="ma-wrap"><p>${esc(s.disclaimer?.renders || '')}</p><p>${esc(s.disclaimer?.independence || '')}</p></div>
    </section>
`;
}

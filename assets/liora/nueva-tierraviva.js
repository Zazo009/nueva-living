// Behaviour for the tierraviva layout: sections come in, the chapter bar marks where
// you are, the four stones open one villa type at a time and the masterplan lights up
// a type's plots. Every rule that hides content is scoped to .tv-js, which this file
// adds, so the page reads in full without it.
(() => {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const all = (selector) => [...document.querySelectorAll(selector)];

  // Decided from the layout box on each paint, not by an observer.
  let pending = all('[data-tv-in]');
  if (reduced) {
    pending.forEach((item) => item.classList.add('is-in'));
    pending = [];
  }
  root.classList.add('tv-js');

  const links = all('[data-chapter]');
  const targets = links.map((link) => document.getElementById(link.dataset.chapter));
  const progress = document.querySelector('[data-tv-progress]');
  let current = null;
  const paint = () => {
    const height = window.innerHeight;
    pending = pending.filter((item) => {
      const box = item.getBoundingClientRect();
      if (!box.height || box.top > height * 0.92) return true;
      item.classList.add('is-in');
      return false;
    });
    const room = root.scrollHeight - height;
    if (progress) progress.style.transform = `scaleX(${room > 0 ? Math.min(1, window.scrollY / room).toFixed(4) : 0})`;
    let index = -1;
    targets.forEach((target, position) => { if (target && target.getBoundingClientRect().top < height * 0.4) index = position; });
    const link = links[index] || null;
    if (link === current) return;
    current = link;
    links.forEach((item) => item.classList.toggle('is-active', item === link));
    const strip = link?.parentElement;
    if (strip && strip.scrollWidth > strip.clientWidth) {
      const shift = link.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth - link.offsetWidth) / 2;
      strip.scrollBy({ left: shift, behavior: reduced ? 'auto' : 'smooth' });
    }
  };
  let waiting = false;
  const queue = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; paint(); });
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  paint();

  const stones = all('[data-tv-stone]');
  stones.forEach((stone) => stone.addEventListener('click', () => {
    const id = stone.dataset.tvStone;
    stones.forEach((item) => {
      item.classList.toggle('is-active', item === stone);
      item.setAttribute('aria-pressed', String(item === stone));
    });
    all('[data-tv-sheet]').forEach((sheet) => sheet.classList.toggle('is-active', sheet.dataset.tvSheet === id));
    queue();
  }));

  const types = all('[data-tv-type]');
  types.forEach((type) => type.addEventListener('click', () => {
    const on = type.getAttribute('aria-pressed') !== 'true';
    types.forEach((item) => item.setAttribute('aria-pressed', String(on && item === type)));
    all('[data-tv-plot]').forEach((plot) => plot.classList.toggle('is-lit', on && plot.dataset.tvPlot === type.dataset.tvType));
  }));
})();

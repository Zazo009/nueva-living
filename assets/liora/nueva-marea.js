// Behaviour for the marea layout of the signature template: text comes in on scroll, the
// chapter bar marks where you are, a thread shows its room, and a home on the building
// opens its row in the list (and the other way round). Nothing here is needed to read the
// page: every rule that hides content is scoped to .ma-js, which this file adds.
(() => {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('ma-js');

  let pending = [...document.querySelectorAll('[data-ma-in]')];
  const reveal = () => {
    const line = window.innerHeight * 0.94;
    pending = pending.filter((item) => {
      if (!reduced && item.getBoundingClientRect().top > line) return true;
      item.classList.add('is-in');
      return false;
    });
  };
  let waiting = false;
  const queue = () => {
    if (waiting || !pending.length) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; reveal(); });
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  reveal();

  const links = [...document.querySelectorAll('.ma-bar [data-chapter]')];
  if (links.length && 'IntersectionObserver' in window) {
    const watch = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((link) => {
        const on = link.dataset.chapter === entry.target.id;
        link.classList.toggle('is-active', on);
        const strip = link.parentElement;
        // Move the strip only; scrollIntoView would move the page too.
        if (on && strip.scrollWidth > strip.clientWidth) {
          const a = link.getBoundingClientRect();
          const b = strip.getBoundingClientRect();
          strip.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: reduced ? 'auto' : 'smooth' });
        }
      });
    }), { rootMargin: '-30% 0px -60% 0px' });
    links.forEach((link) => { const target = document.getElementById(link.dataset.chapter); if (target) watch.observe(target); });
  }

  const threads = [...document.querySelectorAll('[data-ma-thread]')];
  const rooms = [...document.querySelectorAll('[data-ma-room]')];
  threads.forEach((button) => button.addEventListener('click', () => {
    threads.forEach((item) => item.setAttribute('aria-pressed', item === button ? 'true' : 'false'));
    rooms.forEach((room) => room.classList.toggle('is-active', room.dataset.maRoom === button.dataset.maThread));
  }));

  const rows = [...document.querySelectorAll('.ma-home')];
  const marks = [...document.querySelectorAll('[data-ma-home]')];
  rows.forEach((row) => row.addEventListener('toggle', () => {
    if (row.open) rows.forEach((other) => { if (other !== row) other.open = false; });
    marks.forEach((mark) => mark.classList.toggle('is-active', Boolean(document.getElementById(mark.dataset.maHome)?.open)));
  }));
  marks.forEach((mark) => mark.addEventListener('click', (event) => {
    const row = document.getElementById(mark.dataset.maHome);
    if (!row) return;
    event.preventDefault();
    rows.forEach((other) => { other.open = other === row; });
    // After the rows have settled, so the target is measured where it ends up.
    requestAnimationFrame(() => row.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }));
  }));
})();

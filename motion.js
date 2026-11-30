// Scroll motion: shrinking header.
(() => {

  // 1) Header: fixed, gets smaller and solid after scrolling
  const header = document.querySelector('.header');
  if (header) {
    header.classList.add('header-fixed');
    const onScroll = () => header.classList.toggle('scrolled', scrollY > 80);
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // 2) Mobile: dropdown menu behind the burger button
  const burger = document.querySelector('.burger');
  if (burger && header) {
    const close = () => { header.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Menü öffnen'); };
    burger.addEventListener('click', () => {
      const open = header.classList.toggle('menu-open');
      burger.setAttribute('aria-expanded', open);
      burger.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
    });
    header.querySelectorAll('.nav a').forEach(a => a.addEventListener('click', close));
    addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  }
})();

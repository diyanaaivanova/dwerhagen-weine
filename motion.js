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

})();

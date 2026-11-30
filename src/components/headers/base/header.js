// Header behaviour.
// - Stuck shadow: CSS draws it with a scroll-state container query
//   (@container bond-header scroll-state(stuck: block-start)). Browsers
//   without scroll-state queries get .bond-header--scrolled from a passive
//   scroll listener (one rAF per frame at most).
// - Sticky header height in --bond-header-block-size on <html>, for
//   scroll-padding, so focused elements never hide under the header
//   (WCAG 2.4.11).
import { onReady } from '../../../core/scripts/lib/ready.js';

export function initHeader(root = document) {
  const header = root.querySelector('[data-bond-header]:not([data-bond-header-ready])');
  if (!header) return;
  header.setAttribute('data-bond-header-ready', '');

  if (getComputedStyle(header).position === 'sticky' && 'ResizeObserver' in window) {
    new ResizeObserver(() => {
      document.documentElement.style.setProperty('--bond-header-block-size', `${header.offsetHeight}px`);
    }).observe(header);
  }

  if (window.CSS && CSS.supports('container-type', 'scroll-state')) return;
  let queued = false;
  const update = () => {
    queued = false;
    header.classList.toggle('bond-header--scrolled', window.scrollY > 4);
  };
  window.addEventListener('scroll', () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });
  update();
}

onReady(() => initHeader());

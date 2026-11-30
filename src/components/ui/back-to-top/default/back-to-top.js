// Back-to-top. Visibility: CSS scroll-state queries where supported (see
// _back-to-top.scss); elsewhere an IntersectionObserver on a sentinel at the
// top of the page toggles .is-visible. On activation it scrolls to the top
// (smoothly unless reduced motion) and moves focus to <main> once the
// scroll has finished.
import { onReady, prefersReducedMotion } from '../../../../core/scripts/lib/ready.js';

export function initBackToTop(root = document) {
  const link = root.querySelector('[data-bond-back-to-top]:not([data-bond-back-to-top-ready])');
  if (!link) return;
  link.setAttribute('data-bond-back-to-top-ready', '');
  const focusMain = () => {
    const main = document.getElementById('bond-main');
    if (main) main.focus({ preventScroll: true });
  };

  if (!window.CSS?.supports?.('container-type', 'scroll-state')) {
    const sentinel = document.createElement('div');
    sentinel.className = 'bond-back-to-top__sentinel';
    document.body.prepend(sentinel);
    new IntersectionObserver(([entry]) => {
      link.classList.toggle('is-visible', !entry.isIntersecting);
    }).observe(sentinel);
  }

  // Hidden while focused (Home / Page Up with focus on it): focus would fall
  // back to <body>; keep it in the page instead.
  link.addEventListener('focusout', (event) => {
    if (!event.relatedTarget && getComputedStyle(link).visibility === 'hidden') focusMain();
  });

  // scrollTo() returns a promise that settles when the scroll has finished
  // (Chrome/Edge 150+): focus follows the scroll. Elsewhere it returns
  // undefined and focus moves at once (preventScroll: no competing scroll).
  // A newer click supersedes the focus move of an earlier one.
  let scrollId = 0;
  link.addEventListener('click', async (event) => {
    event.preventDefault();
    const id = ++scrollId;
    await window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    if (id === scrollId) focusMain();
  });
}

onReady(() => initBackToTop());

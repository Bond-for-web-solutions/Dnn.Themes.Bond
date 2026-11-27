// Off-canvas navigation drawer. The native <dialog> + showModal() gives the
// focus trap, Escape and back gesture, the inert page and focus return. This
// script makes it a swipeable drawer (navigation-drawer pattern): the dialog
// holds a horizontal scroll-snap scroller with a "closed" stop (scroll start)
// and an "open" stop (scroll end). Opening = showModal() + scroll to the
// sheet; every way of closing (close button, Escape, a tap beside the sheet,
// a swipe) scrolls the sheet out, and an IntersectionObserver closes the
// dialog once it has left the viewport. Also keeps aria-expanded in sync and
// closes the dialog when the viewport grows past the header's own menu.
//
// The menu buttons carry commandfor/command="show-modal" (native, also
// without this script); where Invoker Commands exist the `command` event is
// intercepted, elsewhere a click listener opens the drawer (no polyfill).
import { onReady, up } from '../../../../core/scripts/lib/ready.js';

const invokers = typeof HTMLButtonElement !== 'undefined' && 'commandForElement' in HTMLButtonElement.prototype;
const nextFrames = () => new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); });

export function initOffcanvas(root = document) {
  const dialog = root.querySelector('[data-bond-offcanvas]:not([data-bond-offcanvas-ready])');
  if (!dialog || typeof dialog.showModal !== 'function' || !('IntersectionObserver' in window)) return;
  const scroller = dialog.querySelector('.bond-offcanvas__scroller');
  const sheet = dialog.querySelector('.bond-offcanvas__sheet');
  if (!scroller || !sheet) return;
  dialog.setAttribute('data-bond-offcanvas-ready', '');
  // The dialog now covers the viewport: taps beside the sheet land on the
  // dialog, not on ::backdrop, and are handled below with the slide-out.
  dialog.removeAttribute('closedby');

  const openers = () => document.querySelectorAll(`[data-bond-offcanvas-open][aria-controls="${dialog.id}"]`);
  const setExpanded = (value) => { for (const b of openers()) b.setAttribute('aria-expanded', String(value)); };
  const rtl = () => getComputedStyle(scroller).direction === 'rtl';
  // The open stop is the scroll end: positive scrollLeft in LTR, negative in RTL.
  const scrollToOpen = () => scroller.scrollTo({ left: (rtl() ? -1 : 1) * scroller.scrollWidth, behavior: 'auto' });
  let shown = false; // the sheet has been (partly) on screen since opening

  function finish() {
    shown = false;
    if (dialog.open) dialog.close();
  }

  async function open() {
    if (dialog.open) return;
    shown = false;
    dialog.style.setProperty('--bond-offcanvas-backdrop', '0');
    dialog.showModal();
    setExpanded(true);
    // Start at the closed stop (initial focus may have scrolled the sheet in),
    // let the jump commit, then scroll in: smooth unless reduced motion.
    scroller.scrollTo({ left: 0, behavior: 'instant' });
    const nav = dialog.querySelector('.bond-offcanvas__nav');
    const current = nav && nav.querySelector('[aria-current="page"]');
    if (current) nav.scrollTop += current.getBoundingClientRect().top - nav.getBoundingClientRect().top - nav.clientHeight / 2;
    await nextFrames();
    shown = false;
    if (dialog.open) scrollToOpen();
  }

  function close() {
    if (!dialog.open) return;
    if (!shown || Math.abs(scroller.scrollLeft) < 1) finish();
    else scroller.scrollTo({ left: 0, behavior: 'auto' });
  }

  // State from the sheet's visibility inside the dialog, whatever moved it
  // (button, swipe, snap): fully gone = closed.
  const threshold = 1 / Math.max(window.innerWidth, 1);
  new IntersectionObserver((entries) => {
    const entry = entries[entries.length - 1];
    if (entry.intersectionRatio >= threshold) shown = true;
    else if (shown && dialog.open) finish();
  }, { root: dialog, threshold: [0, threshold, 1] }).observe(sheet);

  // Backdrop fade fallback where scroll-driven animations are missing.
  if (!(window.CSS && CSS.supports('animation-timeline: scroll()'))) {
    scroller.addEventListener('scroll', () => {
      const ratio = Math.min(1, Math.abs(scroller.scrollLeft) / (sheet.offsetWidth || 1));
      dialog.style.setProperty('--bond-offcanvas-backdrop', String(ratio));
    }, { passive: true });
  }

  if (invokers) {
    dialog.addEventListener('command', (event) => {
      if (event.command === 'show-modal') { event.preventDefault(); open(); }
      if (event.command === 'close' || event.command === 'request-close') { event.preventDefault(); close(); }
    });
  }

  // Fallback without Invoker Commands (and for openers without commandfor).
  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-bond-offcanvas-open]');
    if (opener && opener.getAttribute('aria-controls') === dialog.id && !(invokers && opener.hasAttribute('commandfor'))) open();
  });

  dialog.addEventListener('click', (event) => {
    const closer = event.target.closest('[data-bond-offcanvas-close]');
    if (closer && !(invokers && closer.hasAttribute('commandfor'))) close();
    // Light dismiss: a tap on the dimmed area beside the sheet.
    else if (!sheet.contains(event.target)) close();
  });

  // Escape / back gesture: slide out instead of closing at once. A repeated,
  // non-cancelable close request closes immediately.
  dialog.addEventListener('cancel', (event) => {
    if (!event.cancelable) return;
    event.preventDefault();
    close();
  });

  dialog.addEventListener('close', () => {
    shown = false;
    setExpanded(false);
  });

  const wide = up('lg');
  wide.addEventListener('change', (event) => {
    const header = dialog.closest('.bond-header');
    const keepsDialog = header && header.classList.contains('bond-header--minimal');
    if (event.matches && dialog.open && !keepsDialog) dialog.close();
  });
}

onReady(() => initOffcanvas());

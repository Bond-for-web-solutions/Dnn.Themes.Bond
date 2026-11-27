// Disclosure menus (core/menus/main + mobile): site navigation, not an ARIA
// menu - links stay in the Tab order, each parent has its own link and a
// toggle button (aria-expanded + aria-controls) right before its panel.
// Desktop: panels open on hover (pointer devices, CSS), on the toggle, and
// without JavaScript also on keyboard focus (CSS :focus-within). Closing with
// Escape or the toggle adds .is-dismissed, which keeps the panel closed until
// focus or the pointer leaves the item (WCAG 1.4.13).
// Mobile (inside the off-canvas dialog): closed panels get
// hidden="until-found", so find-in-page still reaches their links and opens
// them (beforematch); without support they are plain hidden. Without
// JavaScript every mobile panel stays open as a nested list.
import { onReady } from '../../../core/scripts/lib/ready.js';

const untilFound = typeof HTMLElement !== 'undefined' && 'onbeforematch' in HTMLElement.prototype;
const toggleOf = (item) => item.querySelector(':scope > [data-bond-menu-toggle]');
const panelOf = (item) => item.querySelector(':scope > .bond-menu__panel');

function hidePanel(panel) {
  if (untilFound) panel.setAttribute('hidden', 'until-found');
  else panel.hidden = true;
}

function setOpen(item, open) {
  const toggle = toggleOf(item);
  item.classList.toggle('is-open', open);
  item.classList.toggle('is-dismissed', !open);
  if (toggle) toggle.setAttribute('aria-expanded', String(open));
  const panel = item.closest('.bond-menu--mobile') && panelOf(item);
  if (panel) {
    if (open) panel.removeAttribute('hidden');
    else hidePanel(panel);
  }
}

function closeOthers(menu, keep) {
  for (const item of menu.querySelectorAll('.bond-menu__item--parent.is-open')) {
    if (item !== keep && !item.contains(keep)) setOpen(item, false);
  }
}

export function initMenus(root = document) {
  for (const menu of root.querySelectorAll('[data-bond-menu]:not([data-bond-menu-ready])')) {
    menu.setAttribute('data-bond-menu-ready', '');
    const isDesktop = menu.classList.contains('bond-menu--main');

    if (!isDesktop) {
      // Hidden from script, not in the markup: without JS the list stays open.
      for (const item of menu.querySelectorAll('.bond-menu__item--parent:not(.is-open)')) {
        const panel = panelOf(item);
        if (panel) hidePanel(panel);
      }
      // Find-in-page revealed a closed panel: sync the item and its toggle.
      menu.addEventListener('beforematch', (event) => {
        const item = event.target.closest('.bond-menu__item--parent');
        if (item && panelOf(item) === event.target) setOpen(item, true);
      });
    }

    menu.addEventListener('click', (event) => {
      const toggle = event.target.closest('[data-bond-menu-toggle]');
      if (!toggle || !menu.contains(toggle)) return;
      const item = toggle.closest('.bond-menu__item');
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      if (isDesktop) closeOthers(menu, item);
      setOpen(item, open);
    });

    menu.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      const item = event.target.closest('.bond-menu__item--parent');
      if (!item || item.classList.contains('is-dismissed') && !item.classList.contains('is-open')) return;
      setOpen(item, false);
      const toggle = toggleOf(item);
      if (toggle) toggle.focus();
      // Inside the off-canvas dialog: close the submenu, not the dialog. A
      // canceled keydown is not turned into the dialog's close request.
      event.preventDefault();
      event.stopPropagation();
    });

    if (isDesktop) {
      // Tabbing or Shift+Tabbing out of an item closes its panel.
      menu.addEventListener('focusout', (event) => {
        const item = event.target.closest('.bond-menu__item--parent');
        if (item && event.relatedTarget && !item.contains(event.relatedTarget)) {
          if (item.classList.contains('is-open')) setOpen(item, false);
          item.classList.remove('is-dismissed');
        }
      });
      menu.addEventListener('mouseout', (event) => {
        const item = event.target.closest('.bond-menu__item--parent');
        if (item && !item.contains(event.relatedTarget) && !item.contains(document.activeElement)) item.classList.remove('is-dismissed');
      });
      document.addEventListener('click', (event) => {
        if (!menu.contains(event.target)) closeOthers(menu, null);
      });
    }
  }
}

onReady(() => initMenus());

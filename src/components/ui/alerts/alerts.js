// Dismissible notices: [data-bond-dismiss] inside .bond-notice (fades out,
// then is removed), and Bootstrap alerts' close buttons when Bootstrap's own
// JavaScript is not loaded ("bootstrapJs": false). Focus moves to <main> so
// it is not lost with the removed button.
import { onReady } from '../../../core/scripts/lib/ready.js';
import { playExit } from './exit.js';

export function initAlerts() {
  if (document.documentElement.hasAttribute('data-bond-alerts-ready')) return;
  document.documentElement.setAttribute('data-bond-alerts-ready', '');
  document.addEventListener('click', async (event) => {
    const bondButton = event.target.closest('[data-bond-dismiss]');
    const bsButton = !window.bootstrap && event.target.closest('[data-bs-dismiss="alert"]');
    const button = bondButton || bsButton;
    if (!button) return;
    const box = button.closest(bondButton ? '.bond-notice' : '.alert');
    if (!box || box.hasAttribute('data-closing')) return;
    const main = document.getElementById('bond-main');
    if (main) main.focus({ preventScroll: true });
    if (bondButton) await playExit(box);
    box.remove();
  });
}

onReady(() => initAlerts());

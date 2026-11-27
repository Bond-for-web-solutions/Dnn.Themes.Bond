// Cookie consent (opt-in component). Shows the banner until the visitor
// chooses; stores only "accept" | "reject" in localStorage ("bond-consent");
// dispatches a "bond:consent" event on document ({ detail: choice }).
// Nothing that needs consent runs before "accept": <script type="text/plain"
// data-bond-consent="..."> is re-created as a real script (same attributes
// and text, never innerHTML).
// [data-bond-consent-open] anywhere shows the banner again to change the
// choice. The banner never takes focus on its own (it is a named region at
// the end of the page); after a choice focus returns to where the visitor
// was (the opener) or to <main>.
import { onReady } from '../../../../core/scripts/lib/ready.js';
import { playExit } from '../../alerts/exit.js';

const KEY = 'bond-consent';

function read() {
  try { return window.localStorage.getItem(KEY); } catch { return null; }
}

function write(value) {
  try { window.localStorage.setItem(KEY, value); } catch { /* private mode: ask again next time */ }
}

function activate() {
  for (const placeholder of document.querySelectorAll('script[type="text/plain"][data-bond-consent]')) {
    const script = document.createElement('script');
    for (const attr of placeholder.attributes) {
      if (attr.name !== 'type' && attr.name !== 'data-bond-consent') script.setAttribute(attr.name, attr.value);
    }
    script.text = placeholder.text;
    placeholder.replaceWith(script);
  }
}

// Top layer where popover is supported (togglePopover(force) is a no-op
// when already in that state); elsewhere the fixed bar of _consent.scss.
function toggle(banner, open) {
  banner.removeAttribute('data-closing');
  banner.hidden = !open;
  if (banner.togglePopover) banner.togglePopover(open);
}

export function initConsent(root = document) {
  const banner = root.querySelector('[data-bond-consent]:not(script, [data-bond-consent-ready])');
  if (!banner) return;
  banner.setAttribute('data-bond-consent-ready', '');
  const choice = read();
  if (choice === 'accept') activate();
  if (!choice) toggle(banner, true);
  let opener = null;

  banner.addEventListener('click', (event) => {
    const button = event.target.closest('[data-bond-consent-choice]');
    if (!button) return;
    const value = button.getAttribute('data-bond-consent-choice') === 'accept' ? 'accept' : 'reject';
    write(value);
    const target = opener && opener.isConnected ? opener : document.getElementById('bond-main');
    opener = null;
    if (target) target.focus({ preventScroll: true });
    playExit(banner).then((closing) => closing && toggle(banner, false)); // reopened meanwhile: keep
    if (value === 'accept') activate();
    document.dispatchEvent(new CustomEvent('bond:consent', { detail: value }));
  });

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-bond-consent-open]');
    if (!trigger) return;
    event.preventDefault();
    opener = trigger;
    toggle(banner, true);
    const first = banner.querySelector('[data-bond-consent-choice]');
    if (first) first.focus();
  });
}

onReady(() => initConsent());

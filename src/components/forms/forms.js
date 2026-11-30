// Forms: keep ARIA in sync with the browser's :user-invalid state for fields in
// .bond-form (content and 2sxc forms). The visual error state is pure CSS
// (_forms.scss); this adds what CSS cannot (modern-web-guidance:
// accessible-error-announcement, required-field-feedback,
// validate-input-after-interaction, select-menu-interaction):
//  - aria-invalid="false" until :user-invalid matches, then "true"
//  - the error message (data-bond-error="<id>", or the group's
//    .bond-form__error--deferred) in aria-describedby only while shown
//  - a polite announcement when a field becomes invalid on blur/change;
//    after a failed submit the browser focuses the first invalid field.
// An aria-invalid="true" set by the server is left alone.
import { onReady } from '../../core/scripts/lib/ready.js';
import { announceError, clearAnnouncement, ensureAnnouncer, linkError } from '../../core/authentication/field-errors.js';

const SCOPE = '.bond-form';
const FIELDS = 'input, select, textarea';
const flagged = new WeakSet();
const announced = new WeakSet();

function errorFor(field) {
  const id = field.getAttribute('data-bond-error');
  if (id) return document.getElementById(id);
  const group = field.closest('.bond-form__group');
  const error = group && group.querySelector('.bond-form__error--deferred');
  if (error && !error.id && field.id) error.id = `${field.id}-error`;
  return error;
}

function sync(field, speak = false) {
  if (!field.matches || !field.matches(FIELDS) || !field.closest(SCOPE) || field.type === 'hidden') return;
  const error = errorFor(field);
  const id = error && error.id;
  if (field.matches(':user-invalid')) {
    if (speak && error && !announced.has(field)) {
      announceError(field, error);
      announced.add(field);
    }
    field.setAttribute('aria-invalid', 'true');
    linkError(field, id, true);
    flagged.add(field);
  } else if (flagged.has(field) || field.getAttribute('aria-invalid') !== 'true') {
    field.setAttribute('aria-invalid', 'false');
    linkError(field, id, false);
    flagged.delete(field);
    announced.delete(field);
    clearAnnouncement(field);
  }
}

let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  document.addEventListener('blur', (e) => sync(e.target, true), true);
  document.addEventListener('input', (e) => { if (e.target.hasAttribute && e.target.hasAttribute('aria-invalid')) sync(e.target); });
  // Checkboxes, radios and selects commit on change without losing focus.
  document.addEventListener('change', (e) => sync(e.target, true), true);
  // A failed submit fires "invalid" (no bubbling) on every failing field; the
  // browser focuses the first one, which reads its error: no announcement.
  document.addEventListener('invalid', (e) => { announced.add(e.target); sync(e.target); }, true);
  document.addEventListener('reset', (e) => {
    setTimeout(() => { for (const f of e.target.querySelectorAll(FIELDS)) sync(f); });
  }, true);
}

export function initForms(root = document) {
  // :user-invalid is Baseline widely available; older browsers keep plain fields.
  if (!window.CSS || !CSS.supports('selector(:user-invalid)')) return;
  const fields = root.querySelectorAll(`${SCOPE} :is(${FIELDS})`);
  if (!fields.length) return;
  ensureAnnouncer();
  for (const field of fields) sync(field);
  listen();
}

onReady(() => initForms());

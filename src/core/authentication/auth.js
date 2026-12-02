// Bond authentication enhancements for DNN's own login/registration forms.
// Progressive enhancement only: without this script the forms work exactly as
// DNN renders them. Never touches values, never submits, never clones forms,
// never adds constraints (`required`, `type="email"`): the whole DNN page is
// ONE <form>, so a native constraint here would block every other postback on
// the page (search, language, other modules). DNN validates server-side and
// with its own ASP.NET validators; this script only mirrors their state.
//  - autocomplete tokens, mobile keyboards and no auto-correction on
//    identifiers (password managers, WCAG 1.3.5; modern-web-guidance
//    autofill-sign-in-form / autofill-sign-up-form)
//  - a "Show password" toggle button with aria-pressed (WCAG 3.3.8)
//  - DNN's hover-only field help shown as a hint below the label
//  - native checkboxes/radios kept (DNN's sprite replacement opted out)
//  - DNN validator messages -> aria-invalid + aria-describedby while shown,
//    a polite announcement on change, focus to the first error after a
//    failed submit or a postback with errors (accessible-error-announcement)
// Texts: Bond.resx "Js.*" keys (lib/i18n.js), English fallbacks below.
import { onReady } from '../scripts/lib/ready.js';
import { t } from '../scripts/lib/i18n.js';
import { announceError, clearAnnouncement, ensureAnnouncer, linkError } from './field-errors.js';

const SCOPES = '.dnnLogin, .dnnLoginService, .dnnRegistrationForm, .bond-auth-page .dnnForm, .bond-auth-layout .dnnForm';
const FIELD = 'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="image"]), select, textarea';
const ERRORS = '.dnnFormMessage.dnnFormError, .dnnFormMessage.dnnFormValidationSummary';

// DNN field ids (txtUsername, Email_TextBox, Telephone_TextBox ...) -> autocomplete token.
const TOKENS = [
  [/username|txtuser/, 'username'],
  [/email/, 'email'],
  [/displayname/, 'nickname'],
  [/firstname/, 'given-name'],
  [/lastname/, 'family-name'],
  [/telephone|phone|cell/, 'tel'],
  [/postalcode|zip/, 'postal-code'],
  [/street/, 'address-line1'],
  [/city/, 'address-level2'],
  [/region/, 'address-level1'],
  [/country/, 'country-name'],
  [/website/, 'url'],
];

function setAutocomplete(form) {
  const isRegistration = form.matches('.dnnRegistrationForm') || !!form.closest('.dnnRegistrationForm') || !!form.querySelector('.dnnRegistrationForm');
  const fields = [...form.querySelectorAll(FIELD)].filter((f) => !f.closest('.bond-password__toggle'));
  const passwords = fields.filter((f) => f.type === 'password');
  // Registration, password reset/change: more than one password field.
  const newPassword = isRegistration || passwords.length > 1;
  // "Use email address as username": the email IS the sign-in identifier.
  const emailIsUsername = isRegistration && !fields.some((f) => /username/i.test(f.id));
  for (const field of fields) {
    const id = (field.id || '').toLowerCase();
    // DNN 10 hard-codes AUTOCOMPLETE="off" on the login fields, which shuts out
    // password managers (WCAG 1.3.5): "off" is replaced, any real token kept.
    let token = field.getAttribute('autocomplete');
    if (token && token.trim().toLowerCase() === 'off') token = null;
    if (!token) {
      if (field.type === 'password') token = newPassword || /confirm|new/.test(id) ? 'new-password' : 'current-password';
      else token = (TOKENS.find(([re]) => re.test(id)) || [])[1];
      if (token === 'email' && emailIsUsername) token = 'username';
      if (token) field.setAttribute('autocomplete', token);
    }
    // Identifiers are not prose: no spelling fixes, capitals or auto-correct.
    if (/username|email/.test(id) || /^(username|email)/.test(token || '')) {
      field.spellcheck = false;
      field.setAttribute('autocapitalize', 'none');
      field.setAttribute('autocorrect', 'off');
      // DNN renders type="text"; inputmode gives the email keyboard without
      // native email validation (which would block other postbacks).
      if (/email/.test(id) && field.type === 'text' && !field.hasAttribute('inputmode')) field.inputMode = 'email';
    }
    if (token === 'tel' && field.type === 'text' && !field.hasAttribute('inputmode')) field.inputMode = 'tel';
  }
  // Registration is a multi-field form: "next" until the last field.
  const typed = fields.filter((f) => f.tagName === 'INPUT');
  typed.forEach((f, i) => {
    if (f.hasAttribute('enterkeyhint')) return;
    if (i === typed.length - 1) f.setAttribute('enterkeyhint', 'done');
    else if (isRegistration) f.setAttribute('enterkeyhint', 'next');
  });
}

function addPasswordToggle(input) {
  if (input.closest('.bond-password')) return;
  const wrap = document.createElement('span');
  wrap.className = 'bond-password';
  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);

  // An icon toggle button: constant name, state in aria-pressed. The eye icon
  // (eye-off while pressed) is drawn in CSS and hidden from assistive tech.
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'bond-password__toggle';
  const icon = document.createElement('span');
  icon.className = 'bond-password__icon';
  icon.setAttribute('aria-hidden', 'true');
  button.appendChild(icon);
  const label = t('ShowPasswordLabel', 'Show password');
  button.setAttribute('aria-label', label);
  button.title = label;
  button.setAttribute('aria-pressed', 'false');
  if (input.id) button.setAttribute('aria-controls', input.id);
  button.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(show));
    input.focus();
  });
  wrap.appendChild(button);
}

// DNN's field help lives in a hover-only tooltip (its icon has tabindex="-1"),
// hidden by _auth.scss: show the text as a hint below the label instead, and
// link it to the field (WCAG 3.3.2).
function addHints(form) {
  for (const help of form.querySelectorAll('.dnnTooltip .dnnHelpText')) {
    const label = help.closest('.dnnLabel');
    const forId = label && label.querySelector('label[for]')?.htmlFor;
    const field = forId && document.getElementById(forId);
    const text = help.textContent.replace(/\s+/g, ' ').trim();
    if (!field || !text) continue;
    const hint = document.createElement('p');
    hint.className = 'bond-auth__hint';
    hint.id = `${forId}-bond-hint`;
    hint.textContent = text;
    label.after(hint);
    field.setAttribute('aria-describedby', `${field.getAttribute('aria-describedby') || ''} ${hint.id}`.trim());
  }
}

// DNN's dnnCheckbox plugin (dnn.jquery.js, run on every .dnnForm checkbox and
// radio after page load and each partial postback) hides the native input
// (inline opacity: 0, z-index: -1) and draws a sprite <span class="dnnCheckbox">
// instead. The auth clean slate (`all: revert`) drops that sprite's styling,
// so the box vanished ("Remember login"). Keep the native, branded input:
// opt out with DNN's own `normalCheckBox`/`normalRadioButton` classes (our
// deferred script runs before DNN's jQuery-ready timer), and undo the wrap if
// DNN got there first (after an UpdatePanel postback).
function keepNativeChecks(form) {
  for (const input of form.querySelectorAll('[type=checkbox],[type=radio]')) {
    input.classList.add('normalCheckBox', 'normalRadioButton');
    const sprite = input.nextElementSibling;
    if (sprite?.matches('.dnnCheckbox,.dnnRadiobutton')) {
      // The plugin's state poller keeps updating only the removed sprite.
      sprite.remove();
      input.style.position = input.style.zIndex = input.style.opacity = '';
    }
  }
}

// --- DNN validators -> ARIA ------------------------------------------------
const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
const flagged = new WeakSet();
let submitting = false;

/** Mirror the visible DNN validator messages of one form row into ARIA. */
function syncItem(item, speak) {
  const field = item.querySelector(FIELD);
  const errors = [...item.querySelectorAll('.dnnFormMessage.dnnFormError')].filter((e) => e.id);
  if (!field || !errors.length) return false;
  const visible = errors.filter(shown);
  for (const e of errors) linkError(field, e.id, visible.includes(e));
  if (visible.length) {
    if (speak && !flagged.has(field)) announceError(field, visible[0]);
    field.setAttribute('aria-invalid', 'true');
    flagged.add(field);
    return true;
  }
  field.setAttribute('aria-invalid', 'false');
  if (flagged.has(field)) clearAnnouncement(field);
  flagged.delete(field);
  return false;
}

/** Focus the first invalid field, else the first visible error message. */
function focusFirstError(scope) {
  for (const item of scope.querySelectorAll('.dnnFormItem')) {
    if (syncItem(item, false)) { item.querySelector(FIELD).focus(); return true; }
  }
  const message = [...scope.querySelectorAll(ERRORS)].find(shown);
  if (!message) return false;
  if (!message.hasAttribute('tabindex')) message.setAttribute('tabindex', '-1');
  message.focus();
  return true;
}

function watchValidators(form) {
  const items = [...form.querySelectorAll('.dnnFormItem')].filter((i) => i.querySelector('.dnnFormMessage.dnnFormError'));
  if (items.length) ensureAnnouncer();
  for (const item of items) syncItem(item, false);
  // ASP.NET validators show/hide themselves through their style attribute, on
  // the field's change event and on the submit link's client validation.
  new MutationObserver((records) => {
    const changed = new Set(records.map((r) => r.target.closest('.dnnFormItem')).filter(Boolean));
    if (submitting) {
      submitting = false;
      focusFirstError(form);
      return;
    }
    for (const item of changed) syncItem(item, true);
  }).observe(form, { subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
  // Server-side errors after a postback (full or UpdatePanel): focus moves to
  // them so they are read out (the message may sit just above the form).
  focusFirstError(form.closest('.DnnModule') || form);
}

let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  document.addEventListener('click', (e) => {
    const action = e.target.closest && e.target.closest('.dnnPrimaryAction');
    if (!action || !action.closest(SCOPES)) return;
    submitting = true;
    setTimeout(() => { submitting = false; }, 300);
  }, true);
}

export function initAuth(root = document) {
  for (const form of root.querySelectorAll(SCOPES)) {
    // Every run, before the ready check: a partial postback can re-wrap.
    keepNativeChecks(form);
    // Nested scopes (.dnnLogin > .dnnLoginService): the outer one handles all.
    if (form.hasAttribute('data-bond-auth-ready') || (form.parentElement && form.parentElement.closest(SCOPES))) continue;
    form.setAttribute('data-bond-auth-ready', '');
    setAutocomplete(form);
    addHints(form);
    for (const input of form.querySelectorAll('input[type="password"]')) addPasswordToggle(input);
    watchValidators(form);
    listen();
  }
}

onReady(() => initAuth());

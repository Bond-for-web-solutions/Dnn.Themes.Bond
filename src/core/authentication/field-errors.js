// Shared ARIA bridge for field errors (modern-web-guidance:
// accessible-error-announcement, validate-input-after-interaction).
// Used by auth.js (DNN's own validators) and the forms component (:user-invalid).
//  - the error text is in the field's aria-describedby ONLY while it is shown
//    (a hidden description is still read out)
//  - one polite live region per page announces an error that appears when the
//    user leaves or changes a field, a moment later so it does not talk over
//    the next field; after a failed submit focus moves to the field instead.
let region = null;
let timer = 0;
let announcedField = null;

/** Create the page's polite live region (before anything is announced in it). */
export function ensureAnnouncer() {
  if (region && region.isConnected) return;
  region = document.createElement('div');
  region.className = 'visually-hidden';
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('data-bond-announcer', '');
  document.body.appendChild(region);
}

/** Add (shown) or remove the error element's id in the field's aria-describedby. */
export function linkError(field, id, shown) {
  if (!id) return;
  const ids = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter((x) => x && x !== id);
  if (shown) ids.push(id);
  if (ids.length) field.setAttribute('aria-describedby', ids.join(' '));
  else field.removeAttribute('aria-describedby');
}

// Text as a screen reader reads it: aria-hidden parts out, icon alternatives in.
function spoken(node) {
  const copy = node.cloneNode(true);
  for (const n of copy.querySelectorAll('[aria-hidden="true"]')) n.remove();
  for (const n of copy.querySelectorAll('[role="img"][aria-label]')) n.replaceWith(`${n.getAttribute('aria-label')}: `);
  return copy.textContent.replace(/\s+/g, ' ').trim();
}

/** Announce "<label>: <error>" politely, 500 ms later. */
export function announceError(field, error) {
  ensureAnnouncer();
  const label = field.labels && field.labels[0] ? `${spoken(field.labels[0])}: ` : '';
  clearTimeout(timer);
  region.textContent = '';
  announcedField = field;
  timer = setTimeout(() => { region.textContent = label + spoken(error); }, 500);
}

/** A fixed field's announcement is cleared so it is not found later in the page. */
export function clearAnnouncement(field) {
  if (announcedField !== field || !region) return;
  clearTimeout(timer);
  region.textContent = '';
  announcedField = null;
}

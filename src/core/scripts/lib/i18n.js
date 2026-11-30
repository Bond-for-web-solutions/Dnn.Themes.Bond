/**
 * Localised UI strings for scripts. bond:Theme (controls/Theme.ascx) writes the
 * "Js.*" texts from App_LocalResources/Bond.resx as JSON into
 * <body data-bond-i18n>; ASP.NET encodes the attribute. Sites change them in
 * DNN's language editor like every other theme text.
 */
let cache = null;

function strings() {
  if (cache) return cache;
  cache = {};
  try {
    const raw = document.body && document.body.getAttribute('data-bond-i18n');
    if (raw) cache = JSON.parse(raw) || {};
  } catch {
    cache = {};
  }
  return cache;
}

/** @param {string} key e.g. "ShowPassword" (resx key "Js.ShowPassword") */
export function t(key, fallback) {
  const value = strings()[key];
  return typeof value === 'string' && value ? value : fallback;
}

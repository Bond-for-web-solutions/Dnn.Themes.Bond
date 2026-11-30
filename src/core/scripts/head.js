// Bond Theme - the only script in <head> (-> resources/js/head.js, ~0.3 KB).
// DNN core puts ASP.NET AJAX (MicrosoftAjax.js) on every page, and it listens
// to window "unload". Browsers deprecate unload (Lighthouse Best Practices:
// "Uses deprecated APIs") and it keeps pages out of the back/forward cache.
// This must run before DNN's ScriptResource.axd files; it routes unload
// listeners to "pagehide". A page restored from the back/forward cache with
// ASP.NET AJAX on it (disposed by pagehide) is reloaded instead of shown dead.
document.documentElement.classList.add('bond-js'); // CSS: JavaScript is available

const add = window.addEventListener;
const remove = window.removeEventListener;
const route = (type) => (type === 'unload' ? 'pagehide' : type);

window.addEventListener = function addEventListener(type, ...rest) {
  return add.call(this, route(type), ...rest);
};
window.removeEventListener = function removeEventListener(type, ...rest) {
  return remove.call(this, route(type), ...rest);
};

add.call(window, 'pageshow', (event) => {
  if (event.persisted && window.Sys && window.Sys.Application) window.location.reload();
});

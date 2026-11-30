// Bond Theme - "colorMode": "auto" (-> resources/js/color-mode.js).
// Registered in <head> by bond:Theme only when the site uses the automatic
// colour mode: follows the visitor's OS setting live, before first paint.
const query = window.matchMedia('(prefers-color-scheme: dark)');
const apply = () => document.documentElement.setAttribute('data-bs-theme', query.matches ? 'dark' : 'light');
apply();
query.addEventListener('change', apply);

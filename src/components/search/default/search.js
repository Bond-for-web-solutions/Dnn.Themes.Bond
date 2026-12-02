// Opening the search panel (a native popover, search.ascx) puts the cursor in
// DNN's search field: popovers only focus an [autofocus] element, and DNN's
// skin object renders the field without one.
document.addEventListener('toggle', (event) => {
  const panel = event.target;
  if (event.newState === 'open' && panel.classList && panel.classList.contains('bond-search__panel')) panel.querySelector('input')?.focus();
}, true);

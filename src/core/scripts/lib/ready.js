/**
 * Run `fn` once the DOM is ready AND again after every ASP.NET AJAX partial
 * postback (DNN renders modules - e.g. login - inside UpdatePanels, which
 * replace their DOM and drop anything a script enhanced). Every initialiser
 * passed here must therefore be idempotent (mark processed elements).
 *
 * @param {() => void} fn idempotent initialiser
 */
export function onReady(fn) {
  const run = () => {
    try {
      fn();
    } catch (err) {
      // A theme enhancement must never break DNN's own scripts.
      console.error('[bond] init failed', err);
    }
  };
  const hookPartialPostbacks = () => {
    const prm = window.Sys && window.Sys.WebForms && window.Sys.WebForms.PageRequestManager;
    if (prm && !hookPartialPostbacks.done) {
      prm.getInstance().add_endRequest(run);
      hookPartialPostbacks.done = true;
    }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { run(); hookPartialPostbacks(); }, { once: true });
  } else {
    run();
    hookPartialPostbacks();
  }
}

/** True while the page is in DNN edit mode (module editing UI visible). */
export function isEditMode() {
  return document.body.classList.contains('dnnEditState');
}

/** True when the visitor asked the OS for less motion. */
export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Media query for a Bond breakpoint (from --bond-breakpoint-<name>), e.g. up('lg'). */
export function up(name) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--bond-breakpoint-${name}`).trim() || '62em';
  return window.matchMedia(`(min-width: ${value})`);
}

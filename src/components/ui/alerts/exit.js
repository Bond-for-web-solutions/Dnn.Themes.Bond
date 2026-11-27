// Plays an element's exit transition, then resolves. The exit look is
// styled on [data-closing] (opacity/translate), separate from [hidden] /
// removal, so it works in every browser - also where display cannot be
// transitioned (Firefox). getAnimations() flushes styles, so the transition
// has started; with reduced motion (zero durations) there is none and this
// resolves at once. Callers check data-closing afterwards: a re-open that
// removed it cancels the hide.
export async function playExit(el) {
  el.setAttribute('data-closing', '');
  const animations = el.getAnimations();
  if (animations.length) {
    await Promise.race([
      Promise.allSettled(animations.map((a) => a.finished)),
      new Promise((resolve) => { setTimeout(resolve, 1000); }),
    ]);
  }
  return el.hasAttribute('data-closing');
}

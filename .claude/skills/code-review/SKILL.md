---
name: dnn-code-review
description: Architecture-aware review of changes to the Bond Theme framework - upgrade promise and public API, DNN compatibility (code blocks, panes, skin-object properties, C# 5), component contracts, CSS rules and tokens, accessibility, SEO, performance budgets, security, tests and docs. Use when asked to review a diff, branch or PR in this repo, or before declaring a change done.
---

# Code review checklist

Run first: `pnpm lint && pnpm build && pnpm validate && pnpm test` (+
`pnpm check:csharp` if `src/core/controls` changed, `pnpm test:browser` for any
markup/CSS/JS change). Then review:

1. **Upgrade promise** — nothing shipped under `custom/` or as root
   `custom-*.ascx`; public API (tokens, slots, config keys, panes,
   layouts/containers, `data-bond-*`, resx keys) unchanged, or a major version
   with migration notes; package names untouched.
2. **DNN** — no `<% %>`; server code only in controls, C# 5, compiled; panes
   direct children of layouts; skin-object properties exist in DNN 10.0;
   menus have menudef.xml; DNN functionality used, not replaced.
3. **Components** — `component.json` complete and true; requires/menus
   declared; texts in both resx files; hooks kept.
4. **CSS** — `.bond-*` scope, BEM, tokens (no hard-coded brand values),
   Bootstrap only via the bridge, no ids/!important/@layer, mobile first,
   dark mode aliases.
5. **Accessibility** — keyboard, focus visible, labels/names, 44 px targets,
   reduced motion, contrast in light and dark; no new axe violations.
6. **SEO/perf** — semantic landmarks, one h1 from content, media dimensions,
   budgets, no render-blocking JS.
7. **Security** — encoding, no innerHTML, no inline scripts/handlers, no new
   unvetted dependencies.
8. **Tests/docs** — new behaviour covered (fixture page, rules case,
   behaviour test); screenshot diffs reviewed; docs updated in the same change.

The rules in `.claude/rules/` are the baseline: a change that breaks one is a
finding even if no check catches it.

Report findings with file:line, the failure scenario, and the fix.

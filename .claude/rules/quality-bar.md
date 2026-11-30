# Quality bar (always)

Don't call a change done before:

- `pnpm lint && pnpm build && pnpm validate && pnpm test && pnpm test:browser`
  is green; `pnpm check:csharp` after any change in `src/core/controls/`.
- A screenshot diff is a real change on every client site: look at the
  `*-diff.png`, confirm it is intended, then update baselines. Never update
  them to turn a red test green.
- WCAG 2.2 AA (no new axe violations) and the size budgets in
  `bond.config.json` are not optional; raising a budget needs a reason.
- `publish/` is generated: never edit it.
- Docs (`docs/`) and skills are updated in the same change as the behaviour.
- A new build rule gets a case in `tests/integration/rules.test.mjs`.

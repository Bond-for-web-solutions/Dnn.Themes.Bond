---
paths:
  - "src/components/**"
  - "src/core/resources/**"
---

# Components

- A component = folder with a valid `component.json` (BOND401-410); slot
  variants live at `src/components/<folder>/<variant>/<slot>.ascx`. Scaffold
  with `pnpm new:component`.
- Declare `requires` and `menus` truthfully; a removed variant must no longer
  be referenced anywhere (BOND327/328/404).
- Texts via `<bond:Text Key="...">`; every key in both `Bond.resx` and
  `Bond.nl-NL.resx` (BOND335). Keys are public API.
- Keep existing `data-bond-*` hooks; they are public API.
- New behaviour gets a fixture page or browser test.

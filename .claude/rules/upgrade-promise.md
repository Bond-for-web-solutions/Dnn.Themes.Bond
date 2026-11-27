# Upgrade promise (always)

Every client site installs this package and upgrades it in place. Breaking
these breaks live client sites.

- The package never contains `custom/` or root `custom-*.ascx` (BOND380/381);
  Cleanup never lists them. Never add core
  files with those names. Client work never goes into this repo.
- Never change `dnn.packageName`, `skinName`, `containerName` or
  `containerPackageName` in `bond.config.json`: installed sites upgrade by
  these names.
- Public API = `--bond-*` tokens, slot names and folders, config keys, pane
  names, layout/container file names, `data-bond-*` hooks, `Bond.resx` keys.
  Renaming or removing any of them is a major version with migration notes in
  `docs/upgrading.md`. `.bond-*` class names are not public.
- Generic needs become variants or options in the core; client-specific
  work stays on the client's site.

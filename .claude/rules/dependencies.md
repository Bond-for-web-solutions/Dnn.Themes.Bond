---
paths:
  - "package.json"
  - "pnpm-lock.yaml"
  - "pnpm-workspace.yaml"
  - ".github/workflows/**"
  - "build/lib/csharp.mjs"
---

# Dependencies and supply chain

- New npm dependency only with a clear purpose; exact pinned version at least
  7 days old; no install scripts; must pass pnpm's `trustPolicy`.
- Never weaken `pnpm-workspace.yaml` (`minimumReleaseAge`, `trustPolicy`,
  `strictDepBuilds`, `allowBuilds`) to make an install pass.
- GitHub Actions are pinned by commit SHA; workflows stay `workflow_dispatch`
  unless the user asks otherwise.
- NuGet references of the C# check use fixed versions; nothing from it ships.

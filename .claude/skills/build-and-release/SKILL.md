---
name: build-and-release
description: Build, validate and package the Bond Theme, read build reports and BOND error codes, check server code against DNN, and cut a release (version bump, release notes, snapshot for Cleanup, tag, draft GitHub release). Use for "build", "package", "why did the build fail (BONDnnn)", "release a new version", or VS Code task questions.
---

# Build and release

Docs: `docs/build-system.md` (all codes), `docs/upgrading.md`.

## Build

`pnpm build` (production + ZIP) · `pnpm build:dev` · `pnpm dev` (watch) ·
`pnpm validate` · `pnpm check:csharp`. Output in `publish/`
(never edit). Reports: `reports/build-manifest.json` (sizes, budgets, slots,
cleanup), `validation.json`, `last-failure.json` after a failure.

Errors are `file(line,col): error BONDnnn` — look the code up in
`docs/build-system.md`, fix the SOURCE file named, rebuild. A failed build
leaves the previous output untouched and makes `validate` fail.

## Trying a build in DNN

There is no deploy command. The user installs
`publish/packages/*.zip` in DNN (Settings > Extensions). Never
write to a DNN site yourself.

## Release

1. `bond.config.json` version (semver; major if the public API changes —
   `docs/upgrading.md`), `src/package/ReleaseNotes.txt`.
2. `pnpm lint && pnpm build && pnpm validate && pnpm check:csharp && pnpm test && pnpm test:browser`.
3. `pnpm snapshot` → commit `releases/<dnn-version>.files.json`.
4. Tag `v<version>` (Release workflow: verify, attest, draft release).
Commit/tag/push only when the user asks.

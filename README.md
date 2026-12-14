# herd-kit

Scaffolding and narrow, removable contracts for the independent herd game
repositories. Design source: `herdctl/docs/ORCHESTRATION-V2-RFC.md` §6
(shared resources), §6.3 (recommendation C now, B later for two contracts).

Status: `0.x`, private, **not published to npm**. Nothing here is a framework,
a monorepo, or a shared game runtime.

## Packages

| Package | Responsibility | Runtime | Dependencies |
| --- | --- | --- | --- |
| [`@herd/scaffold`](packages/scaffold/README.md) | Template generator and drift checker for CI, Pages, `tsconfig.json`, `vite.config.ts`, `.gitignore`, README skeleton | Dev-time CLI only; no game imports it | none |
| [`@herd/i18n-contract`](packages/i18n-contract/README.md) | Catalog types, key extraction, missing/extra/placeholder validation, `defineMessages` | 248 lines incl. CLI | none |
| [`@herd/save-contract`](packages/save-contract/README.md) | Versioned save envelope and contiguous migration registry | 143 lines | none |
| [`@herd/audio-contract`](packages/audio-contract/README.md) | Audio manifest and loader/engine interface types | 59 lines | none |

Measured line counts are `wc -l` on `src/*.ts`; they include the small CLIs.
`@herd/scaffold` is a build-time tool: no game imports it, so its size is
template text plus a CLI, not a runtime coupling surface. The three contracts
that a game can import are all under the RFC's ~300-line budget and have zero
runtime dependencies.

## Quick start

```sh
bun install
bun run check          # typecheck every workspace, then bun test
bun run scaffold -- check ../Games/jetman
```

## Scaffold

One source of truth for the boilerplate that is duplicated with divergence
across the games. Adoption is explicit: `check` never writes, and `update`
refuses to overwrite a file edited after generation.

```sh
# read-only survey of any repo; exit 0 unless --strict
bun run scaffold -- check ../Games/jetman
bun run scaffold -- check ../Games/jetman --json > drift.json

# first adoption or regeneration
bun run scaffold -- update ../Games/jetman
```

### What it manages

| Path | Kind | Notes |
| --- | --- | --- |
| `.github/workflows/ci.yml` | managed | typecheck/test/build steps rendered from `package.json` scripts |
| `.github/workflows/pages.yml` | managed | Bun version, branch, optional `.nojekyll` step, relative Vite base |
| `tsconfig.json` | managed | strict Vite/TS base; `tests` included only when `tests/` exists |
| `vite.config.ts` | managed | `base: "./"`; port/`host`/chunk limit only when configured |
| `.gitignore` | managed | Bun/Vite/coverage/env baseline |
| `README.md` | advisory | created when absent; an existing README is never overwritten by default |

### Manifest and update safety

`update` records the sha256 of every file it writes in `<repo>/.herd-kit.json`:

```json
{
  "schema": "herd-kit/1",
  "templateVersion": 1,
  "options": {},
  "files": { "tsconfig.json": "<sha256>" }
}
```

- A missing file is created.
- A file whose bytes still match its recorded hash is regenerated.
- A file that changed since generation is a **conflict**: `update` prints a
  line diff and exits `2` without writing anything.
- A foreign managed file (never generated) is also a conflict.
- `--force` overwrites conflicts; `--adopt` records never-generated managed
  files as the baseline without rewriting them, so a following `update` can
  normalize them safely.
- `--dry-run` plans without touching the filesystem.

Options are inferred from `package.json` on every run, so changing a script
shows up as `outdated` rather than being silently normalized. Per-repo choices
that cannot be inferred (port, branch, Bun version, `.nojekyll`) live under
`"options"` in the manifest and are preserved by `update`.

### Options

| Option | Default | Effect |
| --- | --- | --- |
| `branch` | `main` | push branch in both workflows |
| `bunVersion` | `1.4.5` | `oven-sh/setup-bun` version (observed in 4 of 11 workflows) |
| `checkoutVersion` | `v4` | `actions/checkout` tag |
| `outDir` | `dist` | Pages artifact path |
| `buildCommand` | inferred | omitted from workflows when no build script exists |
| `checkCommand` | `bun run check`, else `bun run typecheck` | typecheck step |
| `testCommand` | `bun run test` | test step |
| `nojekyll` | `false` | adds `touch dist/.nojekyll` |
| `vitePort` | unset | adds `server`/`preview` blocks |
| `viteStrictPort` | `true` | adds `strictPort: true` with the port |
| `viteHost` | `false` | adds `host: true` with the port |
| `chunkSizeWarningLimit` | unset | adds the Vite build option |
| `tsTypes` | `[]` | `compilerOptions.types` |
| `includeTests` | inferred from `tests/` | adds `tests` to `include` |
| `readmeTitle` / `readmeDescription` / `playUrl` | inferred / unset | README skeleton only |

## Contracts

```ts
import { defineMessages, assertCatalogs } from "@herd/i18n-contract";
import { createRegistry, createEnvelope, parseEnvelope } from "@herd/save-contract";
import { defineManifest, type AudioLoader } from "@herd/audio-contract";
```

The contracts own **no strings, no game state, and no engine adapter**. A game
keeps its own `i18n.ts`, save shape, and audio code; adoption is a few imports
that can be deleted in under a day. Removal steps are in each package README.

## Grounding

The templates and option defaults come from the five game repos, not from
preference: eight distinct CI workflow contents across eleven files, Bun
`1.4.5` versus `latest`, `.nojekyll` present in one Pages workflow, and
`base: "./"` in every Vite config. See [docs/drift-report.md](docs/drift-report.md).

## Deliberately not built

- No monorepo migration, shared UI, scenes, physics, level data, balance,
  strings, themes, or renderer.
- No published packages, no `1.0`, no changelog tooling, no release service.
- No automatic adoption into a game (WP-11 owns rollout).
- No shared engine adapters: each game writes its own.
- No reusable GitHub Actions workflow: a remote reusable workflow would couple
  repositories through GitHub's `uses:` resolution; the generated template is
  the single source of truth instead.

## License

MIT. See [LICENSE](LICENSE).

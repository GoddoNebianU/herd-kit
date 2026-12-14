# @herd/scaffold

Template generator and drift checker for herd game repositories. Dev-time only:
no game imports this package at runtime and there is no runtime dependency.

## Commands

```sh
herd-scaffold check <repo> [--json] [--strict] [--diff]
herd-scaffold update <repo> [--dry-run] [--force] [--adopt]
```

- `check` is read-only. It exits `0` when the repo matches, `1` on managed
  drift, `2` on a malformed manifest. An unadopted repo is a survey and exits
  `0`; `--strict` makes missing/foreign managed files exit `1`.
- `update` is all-or-nothing. It writes missing files and files whose bytes
  still match the hash recorded in `.herd-kit.json`. Any other managed file is
  a conflict: it prints a diff and exits `2` without writing. `--force`
  overwrites; `--adopt` records never-generated managed files as the baseline
  without rewriting, so the next `update` can normalize them.

## Statuses

| Status | Meaning | Blocks `update`? |
| --- | --- | --- |
| `match` | bytes equal the current render | no |
| `missing` | file absent | no (created) |
| `outdated` | file equals its recorded hash, but the template/version now renders differently | no (regenerated) |
| `stale-edit` | file no longer equals its recorded hash | yes |
| `foreign` | file exists but was never generated (no manifest entry) | yes |

`README.md` is **advisory**: created when missing, never compared as a failure,
never overwritten without `--force`.

## Programmatic API

```ts
import {
  checkRepo, updateRepo, readManifest,
  resolveOptions, TEMPLATES, TEMPLATE_VERSION,
} from "@herd/scaffold";

const report = checkRepo("/path/to/game", { strict: true, includeDiff: true });
if (!report.ok) console.log(report.files.filter((f) => f.status !== "match"));

const result = updateRepo("/path/to/game", { dryRun: true });
if (!result.ok) console.log(result.conflicts); // path, reason, unified line diff
```

`checkRepo` returns `{ adopted, options, files[], extraWorkflows[], warnings, ok }`.
Extra workflow files (for example a hand-written `deploy.yml`) are listed but
never owned.

## Options

Options are inferred from the repo's `package.json` and `tests/` directory on
every run. Explicit per-repo overrides go in `.herd-kit.json` under `"options"`
and are preserved by `update`:

```json
{
  "schema": "herd-kit/1",
  "templateVersion": 1,
  "options": { "branch": "master", "bunVersion": "1.4.5", "nojekyll": true },
  "files": {}
}
```

See the root README for the full option table. Inferred values are deliberately
not persisted so script changes surface as `outdated`.

## Tests

`bun test packages/scaffold` covers: deterministic rendering; option-sensitive
CI/Pages/Vite output; scaffolding an empty temp repo; no-op second update;
refusal after a local edit (diff shown, file untouched); all-or-nothing refusal
on foreign files; adopt/force flows; template-version healing; read-only
`check`; extra workflow discovery; malformed manifests; CLI exit codes and
`--json`.

## Removing it from a game (under a day)

1. Delete the `herd-scaffold` dev dependency and any `scaffold check` CI job.
2. Delete `.herd-kit.json`.
3. Keep the generated files. Ownership transfers to the game; they are normal
   `ci.yml`, `pages.yml`, `tsconfig.json`, `vite.config.ts`, `.gitignore` files.
4. Nothing else references the package, so no source edits are needed.

## Limits

- Templates are opinionated about Bun + Vite + tsc, not about the engine.
- It does not manage deploy workflows beyond the Pages template, secrets,
  credentials, `package.json`, lockfiles, or game source.
- It never rewrites a file to match another game's choices: everything not
  annotated above is an explicit option.

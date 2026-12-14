# @herd/save-contract

A versioned save envelope and a contiguous migration registry, with pure
functions. It does not own game state fields: the game defines `T` for each
version and the migration reducers.

## Envelope

```ts
import { createEnvelope, isEnvelope, parseEnvelope, stringifyEnvelope } from "@herd/save-contract";

interface V1 { best: number }

const save = createEnvelope(1, { best: 42 }, new Date().toISOString());
// { schema: "herd-save/1", version: 1, data: { best: 42 }, savedAt: "..." }

isEnvelope(JSON.parse(raw));     // structural check
parseEnvelope(raw);              // parse + validate, throws SaveError
stringifyEnvelope(save);         // JSON string
```

## Migration registry

```ts
import { createRegistry, parseEnvelope } from "@herd/save-contract";

const registry = createRegistry([
  { from: 1, to: 2, migrate: (data) => ({ ...(data as V1), stars: 0 }) },
  { from: 2, to: 3, migrate: (data) => ({ ...(data as V2), best: (data as V2).score }) },
]);

const current = registry.migrate(parseEnvelope(raw));
// version is registry.latest; data is the result of every step, in order
```

Guarantees:

- Steps must be `vN -> vN+1`, unique and contiguous from `v1` to `latest`;
  gaps, duplicates and skipped versions throw at `createRegistry` time.
- `migrate` rejects an invalid envelope (`invalid-envelope`) and a version
  outside `v1..latest` (`unknown-version`).
- Migrations run in ascending order; an already-latest envelope returns a new
  envelope with the same data.
- The input envelope and its data are never mutated; each `migrate` returns a
  new object. `savedAt` is preserved.
- An empty registry models a game whose initial schema is still `v1`.

`SaveError.code` is one of `invalid-envelope`, `unknown-version`,
`migration-gap`, `duplicate-step`, `non-sequential-step`.

## Removal (under a day)

1. Keep the game's existing save shape and its own `load`/`save` functions.
2. Inline the envelope read/write (`{ version, data }` plus a JSON parse) and
   the ordered migration loop; keep the tests.
3. Delete the dependency. No game data format depends on this package.

## Limits

- No storage backend, no compression, no encryption, no schema library.
- No automatic field defaults beyond what a migration returns; the game owns
  the reducers and their tests.

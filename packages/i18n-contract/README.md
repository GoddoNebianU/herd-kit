# @herd/i18n-contract

Types, key extraction and validation for flat locale catalogs. It owns no
strings and imports no game: each game keeps its own `i18n.ts` and locale data.
Zero runtime dependencies.

## API

```ts
import {
  assertCatalogs, defineMessages, extractUsedKeys, findUnknownKeys,
  validateCatalogs, type Catalog, type Catalogs,
} from "@herd/i18n-contract";

const EN = defineMessages({
  "menu.play": "PLAY",
  "menu.continue": "CONTINUE · LEVEL {n}",
});

const ZH: Catalog = {
  "menu.play": "开始",
  "menu.continue": "继续 · 第 {n} 关",
};

EN.format("menu.continue", { n: 3 });      // "CONTINUE · LEVEL 3"
EN.has("menu.play");                        // true, narrows the key type
extractUsedKeys(source);                    // static t("key") calls, sorted
findUnknownKeys(source, EN.catalog);        // keys the source uses but the base lacks
assertCatalogs({ en: EN.catalog, "zh-CN": ZH }, "en"); // throws on drift
```

`validateCatalogs(catalogs, baseLocale)` returns `{ ok, issues[] }`. Issues are
`missing-key`, `extra-key`, `placeholder-mismatch`, `empty-value`, and
`not-a-string`, ordered by locale then key.

### CLI

```sh
herd-i18n validate en.json zh-CN.json [--json]
```

Exit `0` clean, `1` drift, `2` bad input. The base locale is the first file's
basename; use it in CI after extracting catalogs, or call `assertCatalogs` from
a unit test against the game's TS tables.

## Adoption sketch

Keep the game's existing table shape; wrap the base catalog and validate the
others in a test:

```ts
const EN = defineMessages({ /* existing keys and strings */ });
const ZH = { /* existing keys and strings */ } satisfies Record<keyof typeof EN.catalog, string>;
assertCatalogs({ en: EN.catalog, "zh-CN": ZH }, "en");
```

The game's `t()` can delegate to `EN.format` or keep its own implementation.
No strings move into this repository.

## Removal (under a day)

1. Delete the import of `defineMessages`/`assertCatalogs` and the validation
   test, or keep the test and inline the three-line placeholder comparison.
2. Delete the dependency. The game's tables and `t()` remain untouched.

## Limits

- Flat string catalogs only; no plural rules, gender, or number formatting.
- `extractUsedKeys` is lexical: it finds static `t("...")` calls and ignores
  computed keys, so it is a linter aid, not a compiler.

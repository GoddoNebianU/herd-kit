import { describe, expect, test } from "bun:test";
import {
  createEnvelope,
  createRegistry,
  isEnvelope,
  parseEnvelope,
  SaveError,
  SAVE_SCHEMA,
  stringifyEnvelope,
  type Migration,
  type SaveErrorCode,
} from "../src/index.ts";

interface V1 {
  score: number;
}
interface V2 extends V1 {
  stars: number;
}
interface V3 extends V2 {
  best: number;
}

const MIGRATIONS: Migration[] = [
  {
    from: 1,
    to: 2,
    migrate: (data) => {
      const v1 = data as V1;
      return { ...v1, stars: 0 } satisfies V2;
    },
  },
  {
    from: 2,
    to: 3,
    migrate: (data) => {
      const v2 = data as V2;
      return { ...v2, best: v2.score } satisfies V3;
    },
  },
];

function expectSaveError(run: () => unknown, code: SaveErrorCode): void {
  try {
    run();
    throw new Error("expected SaveError");
  } catch (error) {
    expect(error).toBeInstanceOf(SaveError);
    expect((error as SaveError).code).toBe(code);
  }
}

describe("envelope", () => {
  test("creates and narrows valid envelopes", () => {
    const envelope = createEnvelope(1, { score: 3 }, "2026-12-14T00:00:00.000Z");
    expect(envelope).toEqual({
      schema: SAVE_SCHEMA,
      version: 1,
      data: { score: 3 },
      savedAt: "2026-12-14T00:00:00.000Z",
    });
    expect(isEnvelope(envelope)).toBe(true);
    expect(isEnvelope({ schema: SAVE_SCHEMA, version: 1.5, data: {} })).toBe(false);
    expect(isEnvelope({ schema: SAVE_SCHEMA, version: 1 })).toBe(false);
    expect(isEnvelope({ schema: "other", version: 1, data: {} })).toBe(false);
  });

  test("round-trips through JSON", () => {
    const envelope = createEnvelope(2, { score: 1, stars: 2 });
    expect(parseEnvelope(stringifyEnvelope(envelope))).toEqual(envelope);
    expect(() => parseEnvelope("not json")).toThrow(SaveError);
    expect(() => parseEnvelope('{"version":1}')).toThrow(SaveError);
  });
});

describe("migration registry", () => {
  test("migrates v1 to the latest version through the whole chain", () => {
    const registry = createRegistry(MIGRATIONS);
    expect(registry.latest).toBe(3);
    expect(registry.versions).toEqual([1, 2, 3]);
    const migrated = registry.migrate(createEnvelope(1, { score: 7 } satisfies V1, "then"));
    expect(migrated).toEqual({ schema: SAVE_SCHEMA, version: 3, data: { score: 7, stars: 0, best: 7 }, savedAt: "then" });
  });

  test("is pure: the input envelope and data are untouched", () => {
    const registry = createRegistry(MIGRATIONS);
    const data = { score: 5 };
    const input = createEnvelope(1, data);
    const snapshot = JSON.stringify(input);
    registry.migrate(input);
    expect(JSON.stringify(input)).toBe(snapshot);
    expect(data).toEqual({ score: 5 });
  });

  test("migrating the latest version is an identity on data", () => {
    const registry = createRegistry(MIGRATIONS);
    const input = createEnvelope(3, { score: 5, stars: 1, best: 5 });
    const output = registry.migrate(input);
    expect(output.version).toBe(3);
    expect(output.data).toEqual(input.data);
    expect(output).not.toBe(input);
  });

  test("empty registry models an initial v1 schema", () => {
    const registry = createRegistry([]);
    expect(registry.latest).toBe(1);
    expect(registry.migrate(createEnvelope(1, { any: true })).version).toBe(1);
    expectSaveError(() => registry.migrate(createEnvelope(2, {})), "unknown-version");
  });

  test("rejects unknown versions and invalid envelopes", () => {
    const registry = createRegistry(MIGRATIONS);
    expectSaveError(() => registry.migrate(createEnvelope(0, {})), "invalid-envelope");
    expectSaveError(() => registry.migrate(createEnvelope(4, {})), "unknown-version");
    expectSaveError(() => registry.migrate({ version: 1, data: {} }), "invalid-envelope");
    expectSaveError(() => registry.migrate(null), "invalid-envelope");
  });

  test("chain is contiguous and empty at the latest version", () => {
    const registry = createRegistry(MIGRATIONS);
    expect(registry.chain(1).map((step) => step.to)).toEqual([2, 3]);
    expect(registry.chain(2).map((step) => step.to)).toEqual([3]);
    expect(registry.chain(3)).toEqual([]);
    expectSaveError(() => registry.chain(9), "unknown-version");
  });

  test("registry construction rejects gaps, duplicates and non-sequential steps", () => {
    expectSaveError(() => createRegistry([MIGRATIONS[1]!]), "migration-gap");
    expectSaveError(() => createRegistry([MIGRATIONS[0]!, { ...MIGRATIONS[0]! }]), "duplicate-step");
    expectSaveError(
      () => createRegistry([{ from: 1, to: 3, migrate: (data) => data }]),
      "non-sequential-step",
    );
    expectSaveError(
      () => createRegistry([{ from: 2, to: 1, migrate: (data) => data }]),
      "non-sequential-step",
    );
  });
});

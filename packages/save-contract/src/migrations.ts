import { createEnvelope, isEnvelope, SAVE_SCHEMA, type Envelope } from "./envelope.ts";

export type SaveErrorCode =
  | "invalid-envelope"
  | "unknown-version"
  | "migration-gap"
  | "duplicate-step"
  | "non-sequential-step";

export class SaveError extends Error {
  readonly code: SaveErrorCode;

  constructor(code: SaveErrorCode, message: string) {
    super(message);
    this.name = "SaveError";
    this.code = code;
  }
}

/** One step. `migrate` must be pure and return the next version's data. */
export interface Migration<From extends number = number, To extends number = number> {
  readonly from: From;
  readonly to: To;
  migrate(data: unknown): unknown;
}

export interface MigrationRegistry {
  readonly latest: number;
  readonly versions: readonly number[];
  chain(from: number): readonly Migration[];
  migrate(raw: unknown): Envelope;
}

/**
 * Builds a contiguous v1..latest registry. An empty registry means the initial
 * schema version 1 has no migrations yet.
 */
export function createRegistry(migrations: readonly Migration[]): MigrationRegistry {
  const byFrom = new Map<number, Migration>();
  for (const migration of migrations) {
    if (
      !Number.isInteger(migration.from) ||
      !Number.isInteger(migration.to) ||
      migration.from < 1 ||
      migration.to !== migration.from + 1
    ) {
      throw new SaveError(
        "non-sequential-step",
        `migration must go from vN to vN+1, got v${migration.from} -> v${migration.to}`,
      );
    }
    if (byFrom.has(migration.from)) {
      throw new SaveError("duplicate-step", `duplicate migration from v${migration.from}`);
    }
    byFrom.set(migration.from, migration);
  }
  const latest = migrations.length === 0 ? 1 : Math.max(...migrations.map((migration) => migration.to));
  for (let version = 1; version < latest; version += 1) {
    if (!byFrom.has(version)) {
      throw new SaveError("migration-gap", `no migration from v${version} (latest is v${latest})`);
    }
  }
  const versions = Array.from({ length: latest }, (_, index) => index + 1);

  function chain(from: number): readonly Migration[] {
    if (!Number.isInteger(from) || from < 1 || from > latest) {
      throw new SaveError("unknown-version", `cannot migrate from v${from}; supported versions are v1..v${latest}`);
    }
    const steps: Migration[] = [];
    for (let version = from; version < latest; version += 1) steps.push(byFrom.get(version)!);
    return steps;
  }

  return {
    latest,
    versions,
    chain,
    migrate(raw: unknown): Envelope {
      if (!isEnvelope(raw)) {
        throw new SaveError("invalid-envelope", `expected a ${SAVE_SCHEMA} envelope with an integer version >= 1`);
      }
      const steps = chain(raw.version);
      let data = raw.data;
      for (const step of steps) data = step.migrate(data);
      return createEnvelope(latest, data, raw.savedAt);
    },
  };
}

export function stringifyEnvelope(envelope: Envelope): string {
  if (!isEnvelope(envelope)) throw new SaveError("invalid-envelope", "cannot serialize an invalid envelope");
  return JSON.stringify(envelope);
}

export function parseEnvelope(json: string): Envelope {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    throw new SaveError("invalid-envelope", `save is not valid JSON: ${(error as Error).message}`);
  }
  if (!isEnvelope(parsed)) throw new SaveError("invalid-envelope", "save JSON is not a herd-save envelope");
  return parsed;
}

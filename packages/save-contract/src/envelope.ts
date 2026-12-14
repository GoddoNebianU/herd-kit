export const SAVE_SCHEMA = "herd-save/1" as const;

export interface Envelope<T = unknown, V extends number = number> {
  readonly schema: typeof SAVE_SCHEMA;
  readonly version: V;
  readonly data: T;
  readonly savedAt?: string;
}

export function createEnvelope<T, V extends number>(version: V, data: T, savedAt?: string): Envelope<T, V> {
  return savedAt === undefined
    ? { schema: SAVE_SCHEMA, version, data }
    : { schema: SAVE_SCHEMA, version, data, savedAt };
}

export function isEnvelope(value: unknown): value is Envelope {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (record.schema !== SAVE_SCHEMA) return false;
  if (typeof record.version !== "number" || !Number.isInteger(record.version) || record.version < 1) return false;
  if (!Object.hasOwn(record, "data")) return false;
  if (record.savedAt !== undefined && typeof record.savedAt !== "string") return false;
  return true;
}

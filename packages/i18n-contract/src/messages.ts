import type { Catalog, Params } from "./types.ts";

export function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

export interface Messages<C extends Catalog> {
  readonly catalog: Readonly<C>;
  keys(): (keyof C & string)[];
  has(key: string): key is keyof C & string;
  format(key: keyof C & string, params?: Params): string;
}

/**
 * Freezes a literal message table, preserves its key union, and returns a
 * formatter. The game still owns and exports the table; this adds typing and
 * interpolation only.
 */
export function defineMessages<const C extends Catalog>(catalog: C): Messages<C> {
  const frozen = Object.freeze({ ...catalog });
  const keys = Object.keys(frozen) as (keyof C & string)[];
  return Object.freeze({
    catalog: frozen,
    keys: () => [...keys],
    has: (key: string): key is keyof C & string => Object.hasOwn(frozen, key),
    format: (key: keyof C & string, params?: Params) => interpolate(frozen[key], params),
  });
}

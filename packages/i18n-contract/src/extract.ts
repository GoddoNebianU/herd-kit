import type { Catalog } from "./types.ts";

const CALL_PATTERN = /\bt\(\s*["'`]([^"'`\n]+)["'`]/g;

/** Sorted keys of a catalog object. */
export function extractCatalogKeys(catalog: Catalog): string[] {
  return Object.keys(catalog).sort();
}

/**
 * Sorted keys referenced by static `t("key")` calls in a source string.
 * Dynamic keys (`t(\`level.${id}.name\`)`) are intentionally not guessed.
 */
export function extractUsedKeys(source: string): string[] {
  const keys = new Set<string>();
  for (const match of source.matchAll(CALL_PATTERN)) {
    const key = match[1]!;
    if (!key.includes("${")) keys.add(key);
  }
  return [...keys].sort();
}

/** Keys the source uses that the base catalog does not define. */
export function findUnknownKeys(source: string, catalog: Catalog): string[] {
  return extractUsedKeys(source).filter((key) => !(key in catalog));
}

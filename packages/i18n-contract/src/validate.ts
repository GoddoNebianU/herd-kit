import type { Catalog, Catalogs, IssueKind, LocaleId, ValidationIssue, ValidationResult } from "./types.ts";

export const PLACEHOLDER_PATTERN = /\{([A-Za-z_][A-Za-z0-9_]*)\}/g;

/** Sorted, de-duplicated `{name}` placeholders in a template. */
export function extractPlaceholders(template: string): string[] {
  const names = new Set<string>();
  for (const match of template.matchAll(PLACEHOLDER_PATTERN)) names.add(match[1]!);
  return [...names].sort();
}

export class I18nValidationError extends Error {
  readonly issues: ValidationIssue[];

  constructor(issues: ValidationIssue[]) {
    const head = issues.slice(0, 5).map((issue) => `${issue.kind} ${issue.locale}:${issue.key}`);
    const more = issues.length > head.length ? ` (+${issues.length - head.length} more)` : "";
    super(`i18n catalogs failed validation: ${head.join(", ")}${more}`);
    this.name = "I18nValidationError";
    this.issues = issues;
  }
}

function issue(kind: IssueKind, locale: LocaleId, key: string, detail: string): ValidationIssue {
  return { kind, locale, key, detail };
}

/**
 * Compares every locale against the base catalog's keys. Reports missing keys,
 * extra keys, empty values and placeholder-set mismatches, all deterministically
 * ordered. The base locale must exist.
 */
export function validateCatalogs(catalogs: Catalogs, baseLocale: LocaleId): ValidationResult {
  const base: Catalog | undefined = catalogs[baseLocale];
  if (!base) throw new Error(`base locale "${baseLocale}" is missing from the catalogs`);
  const issues: ValidationIssue[] = [];
  const baseKeys = Object.keys(base).sort();

  for (const locale of Object.keys(catalogs).sort()) {
    const catalog = catalogs[locale]!;
    for (const key of baseKeys) {
      const expected = base[key]!;
      const value = catalog[key];
      if (value === undefined) {
        issues.push(issue("missing-key", locale, key, `missing in ${locale}`));
        continue;
      }
      if (typeof value !== "string") {
        issues.push(issue("not-a-string", locale, key, `value is ${typeof value}`));
        continue;
      }
      if (value.trim() === "") {
        issues.push(issue("empty-value", locale, key, "value is blank"));
        continue;
      }
      const expectedNames = extractPlaceholders(expected);
      const actualNames = extractPlaceholders(value);
      if (expectedNames.join(",") !== actualNames.join(",")) {
        issues.push(
          issue(
            "placeholder-mismatch",
            locale,
            key,
            `expected {${expectedNames.join("} {")}} but found {${actualNames.join("} {")}}`,
          ),
        );
      }
    }
    for (const key of Object.keys(catalog).sort()) {
      if (!(key in base)) {
        issues.push(issue("extra-key", locale, key, `not present in ${baseLocale}`));
      }
    }
  }

  return { ok: issues.length === 0, issues };
}

export function assertCatalogs(catalogs: Catalogs, baseLocale: LocaleId): void {
  const result = validateCatalogs(catalogs, baseLocale);
  if (!result.ok) throw new I18nValidationError(result.issues);
}

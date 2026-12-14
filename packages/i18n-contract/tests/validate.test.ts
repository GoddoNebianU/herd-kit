import { describe, expect, test } from "bun:test";
import {
  assertCatalogs,
  extractPlaceholders,
  I18nValidationError,
  validateCatalogs,
  type Catalog,
  type Catalogs,
} from "../src/index.ts";

const EN: Catalog = {
  "doc.title": "Bunny Shooter",
  "menu.continue": "CONTINUE · LEVEL {n}",
  "menu.stars": "{stars} / {total} STARS",
};

describe("extractPlaceholders", () => {
  test("returns sorted unique names", () => {
    expect(extractPlaceholders("{b} and {a} and {b}")).toEqual(["a", "b"]);
    expect(extractPlaceholders("no placeholders")).toEqual([]);
    expect(extractPlaceholders("{1bad} {good_1}")).toEqual(["good_1"]);
  });
});

describe("validateCatalogs", () => {
  test("accepts catalogs with identical keys and placeholders", () => {
    const catalogs: Catalogs = {
      en: EN,
      "zh-CN": {
        "doc.title": "兔子射手",
        "menu.continue": "继续 · 第 {n} 关",
        "menu.stars": "{stars} / {total} 颗星",
      },
    };
    const result = validateCatalogs(catalogs, "en");
    expect(result).toEqual({ ok: true, issues: [] });
  });

  test("reports missing, extra, placeholder, empty and non-string values", () => {
    const catalogs: Catalogs = {
      en: { ...EN },
      zh: {
        "doc.title": "兔子射手",
        "menu.continue": "继续 · 第 {level} 关",
        "menu.stars": "   ",
        "extra.key": "多余",
      },
    };
    (catalogs.zh as Record<string, unknown>)["menu.broken"] = 42;
    (catalogs.en as Record<string, unknown>)["menu.broken"] = "broken";

    const result = validateCatalogs(catalogs, "en");
    const kinds = result.issues.map((issue) => `${issue.kind}:${issue.locale}:${issue.key}`);
    expect(kinds).toContain("placeholder-mismatch:zh:menu.continue");
    expect(kinds).toContain("empty-value:zh:menu.stars");
    expect(kinds).toContain("extra-key:zh:extra.key");
    expect(kinds).toContain("not-a-string:zh:menu.broken");
  });

  test("reports keys present only in the base locale as missing", () => {
    const catalogs: Catalogs = { en: { ...EN, "missing.only.in.base": "x" }, fr: { ...EN } };
    const result = validateCatalogs(catalogs, "en");
    expect(result.issues).toContainEqual({
      kind: "missing-key",
      locale: "fr",
      key: "missing.only.in.base",
      detail: "missing in fr",
    });
  });

  test("requires the base locale", () => {
    expect(() => validateCatalogs({ zh: {} }, "en")).toThrow(/base locale "en"/);
  });

  test("assertCatalogs throws with all issues attached", () => {
    const catalogs: Catalogs = { en: EN, zh: {} };
    try {
      assertCatalogs(catalogs, "en");
      throw new Error("expected assertCatalogs to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(I18nValidationError);
      expect((error as I18nValidationError).issues).toHaveLength(3);
    }
  });
});

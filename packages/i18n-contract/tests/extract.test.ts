import { describe, expect, test } from "bun:test";
import { extractCatalogKeys, extractUsedKeys, findUnknownKeys, type Catalog } from "../src/index.ts";

const CATALOG: Catalog = { "menu.play": "PLAY", "doc.title": "Title", "game.win": "WIN" };

describe("extraction", () => {
  test("extracts catalog keys in sorted order", () => {
    expect(extractCatalogKeys(CATALOG)).toEqual(["doc.title", "game.win", "menu.play"]);
  });

  test("extracts static t() calls and ignores dynamic keys", () => {
    const source = `
      const a = t("menu.play");
      const b = t('game.win');
      const c = t(\`doc.title\`);
      const dynamic = t(\`level.\${id}.name\`);
      const notATranslation = format("other");
      const again = t("menu.play");
    `;
    expect(extractUsedKeys(source)).toEqual(["doc.title", "game.win", "menu.play"]);
  });

  test("findUnknownKeys reports only keys absent from the catalog", () => {
    expect(findUnknownKeys('t("menu.play"); t("menu.missing");', CATALOG)).toEqual(["menu.missing"]);
  });
});

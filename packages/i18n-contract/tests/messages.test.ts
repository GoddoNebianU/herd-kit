import { describe, expect, test } from "bun:test";
import { defineMessages, interpolate } from "../src/index.ts";

const messages = defineMessages({
  "menu.play": "PLAY",
  "menu.continue": "CONTINUE · LEVEL {n}",
  "menu.stars": "{stars} / {total} STARS",
});

describe("defineMessages", () => {
  test("formats and preserves literal keys", () => {
    expect(messages.format("menu.play")).toBe("PLAY");
    expect(messages.format("menu.continue", { n: 3 })).toBe("CONTINUE · LEVEL 3");
    expect(messages.format("menu.stars", { stars: 2, total: 24 })).toBe("2 / 24 STARS");
    expect(messages.keys()).toEqual(["menu.play", "menu.continue", "menu.stars"]);
  });

  test("has narrows unknown keys", () => {
    expect(messages.has("menu.play")).toBe(true);
    expect(messages.has("menu.nope")).toBe(false);
  });

  test("the catalog is frozen but the source object is not shared", () => {
    const source = { key: "value" };
    const wrapped = defineMessages(source);
    expect(Object.isFrozen(wrapped.catalog)).toBe(true);
    expect(wrapped.catalog).not.toBe(source);
    source.key = "changed";
    expect(wrapped.catalog.key).toBe("value");
  });
});

describe("interpolate", () => {
  test("leaves unknown placeholders intact", () => {
    expect(interpolate("{known} {unknown}", { known: "x" })).toBe("x {unknown}");
    expect(interpolate("no params")).toBe("no params");
  });
});

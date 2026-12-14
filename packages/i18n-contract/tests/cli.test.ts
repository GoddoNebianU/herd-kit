import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runI18nCli, type CliIO } from "../src/cli.ts";

const dirs: string[] = [];

function capture(): { io: CliIO; lines: string[]; errors: string[] } {
  const lines: string[] = [];
  const errors: string[] = [];
  return { io: { out: (line) => lines.push(line), err: (line) => errors.push(line) }, lines, errors };
}

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "herd-kit-i18n-"));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("herd-i18n cli", () => {
  test("exit 0 on matching catalogs", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "en.json"), JSON.stringify({ "menu.play": "PLAY" }));
    writeFileSync(join(dir, "zh-CN.json"), JSON.stringify({ "menu.play": "开始" }));
    const { io, lines } = capture();
    expect(runI18nCli(["validate", join(dir, "en.json"), join(dir, "zh-CN.json")], io)).toBe(0);
    expect(lines.join("\n")).toContain("ok: 2 catalog(s), base en");
  });

  test("exit 1 and prints issues on drift", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "en.json"), JSON.stringify({ "menu.play": "PLAY" }));
    writeFileSync(join(dir, "zh-CN.json"), JSON.stringify({}));
    const { io, lines } = capture();
    expect(runI18nCli(["validate", join(dir, "en.json"), join(dir, "zh-CN.json")], io)).toBe(1);
    expect(lines.join("\n")).toContain("missing-key  zh-CN:menu.play");
  });

  test("exit 2 on bad input", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "en.json"), "[]");
    const { io, errors } = capture();
    expect(runI18nCli(["validate", join(dir, "en.json"), join(dir, "zh.json")], io)).toBe(2);
    expect(errors.join("\n")).toContain("herd-i18n:");
  });

  test("rejects duplicate locale ids", () => {
    const dir = tempDir();
    mkdirSync(join(dir, "a"));
    mkdirSync(join(dir, "b"));
    writeFileSync(join(dir, "a", "en.json"), "{}");
    writeFileSync(join(dir, "b", "en.json"), "{}");
    const { io, errors } = capture();
    expect(runI18nCli(["validate", join(dir, "a", "en.json"), join(dir, "b", "en.json")], io)).toBe(2);
    expect(errors.join("\n")).toContain("duplicate locale id");
  });
});

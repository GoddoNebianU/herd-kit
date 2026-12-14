import { existsSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import type { ScaffoldOptions, UserOptions } from "./types.ts";

export const TEMPLATE_VERSION = 1;
export const MANIFEST_FILE = ".herd-kit.json";

const DEFAULTS: ScaffoldOptions = {
  branch: "main",
  bunVersion: "1.4.5",
  checkoutVersion: "v4",
  outDir: "dist",
  buildCommand: null,
  checkCommand: null,
  testCommand: null,
  nojekyll: false,
  vitePort: null,
  viteStrictPort: true,
  viteHost: false,
  chunkSizeWarningLimit: null,
  tsTypes: [],
  includeTests: false,
  readmeTitle: "Game",
  readmeDescription: "",
  playUrl: null,
};

interface PackageJson {
  name?: string;
  description?: string;
  scripts?: Record<string, string>;
}

function readPackage(repo: string): PackageJson | null {
  try {
    return JSON.parse(readFileSync(join(repo, "package.json"), "utf8")) as PackageJson;
  } catch {
    return null;
  }
}

export function titleFromName(name: string): string {
  return name
    .replace(/^@[^/]+\//, "")
    .split(/[-_.\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function command(scripts: Record<string, string>, name: string): string | null {
  return typeof scripts[name] === "string" ? `bun run ${name}` : null;
}

/**
 * Options inferred from files the scaffold does not own (`package.json`, the
 * presence of `tests/`). Inferred values are never persisted, so editing a
 * script later shows up as `outdated` instead of being silently normalized.
 */
export function inferOptions(repo: string): UserOptions {
  const pkg = readPackage(repo);
  const scripts = pkg?.scripts ?? {};
  return {
    checkCommand: scripts.check ? command(scripts, "check") : command(scripts, "typecheck"),
    testCommand: command(scripts, "test"),
    buildCommand: command(scripts, "build"),
    includeTests: existsSync(join(repo, "tests")),
    readmeTitle: pkg?.name ? titleFromName(pkg.name) : titleFromName(basename(resolve(repo))),
    readmeDescription: pkg?.description ?? "",
  };
}

/** Defaults, then inference, then explicit `.herd-kit.json` overrides. */
export function resolveOptions(repo: string, user: UserOptions = {}): ScaffoldOptions {
  const merged = { ...DEFAULTS, ...inferOptions(repo) };
  for (const key of Object.keys(user) as (keyof UserOptions)[]) {
    const value = user[key];
    if (value !== undefined) {
      (merged as Record<string, unknown>)[key] = value;
    }
  }
  return merged;
}

#!/usr/bin/env bun
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import type { Catalog, Catalogs } from "./types.ts";
import { validateCatalogs } from "./validate.ts";

export interface CliIO {
  out(line: string): void;
  err(line: string): void;
}

const USAGE = `herd-i18n — locale catalog validation

Usage:
  herd-i18n validate <base.json> <other.json>... [--json]

Each file is a flat JSON object of message key to string. The first file's
basename (without .json) is the base locale. Exit 0 clean, 1 drift, 2 error.
`;

const defaultIO: CliIO = {
  out: (line) => console.log(line),
  err: (line) => console.error(line),
};

export function runI18nCli(argv: string[], io: CliIO = defaultIO): number {
  const [command, ...rest] = argv;
  if (!command || command === "--help" || command === "-h") {
    io.out(USAGE);
    return command ? 0 : 2;
  }
  if (command !== "validate") {
    io.err(`unknown command: ${command}`);
    return 2;
  }
  const files = rest.filter((arg) => !arg.startsWith("--"));
  if (files.length < 2) {
    io.err("validate needs a base catalog and at least one other locale file");
    return 2;
  }
  const catalogs: Catalogs = {};
  try {
    for (const file of files) {
      const locale = basename(file).replace(/\.json$/, "");
      if (catalogs[locale]) throw new Error(`duplicate locale id "${locale}" (${file})`);
      const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error(`${file} must be a JSON object`);
      }
      catalogs[locale] = parsed as Catalog;
    }
  } catch (error) {
    io.err(`herd-i18n: ${(error as Error).message}`);
    return 2;
  }

  const base = basename(files[0]!).replace(/\.json$/, "");
  const result = validateCatalogs(catalogs, base);
  if (rest.includes("--json")) {
    io.out(JSON.stringify(result, null, 2));
  } else if (result.ok) {
    io.out(`ok: ${Object.keys(catalogs).length} catalog(s), base ${base}`);
  } else {
    for (const issue of result.issues) {
      io.out(`${issue.kind}  ${issue.locale}:${issue.key}  ${issue.detail}`);
    }
  }
  return result.ok ? 0 : 1;
}

if (import.meta.main) process.exit(runI18nCli(process.argv.slice(2)));

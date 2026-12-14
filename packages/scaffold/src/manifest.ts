import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { MANIFEST_FILE } from "./options.ts";
import type { Manifest, UserOptions } from "./types.ts";

export class ScaffoldError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScaffoldError";
  }
}

export function manifestPath(repo: string): string {
  return join(repo, MANIFEST_FILE);
}

export function readManifest(repo: string): Manifest | null {
  const path = manifestPath(repo);
  if (!existsSync(path)) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new ScaffoldError(`${MANIFEST_FILE} is not valid JSON: ${(error as Error).message}`);
  }
  if (!raw || typeof raw !== "object") throw new ScaffoldError(`${MANIFEST_FILE} must be an object`);
  const record = raw as Record<string, unknown>;
  if (record.schema !== "herd-kit/1") {
    throw new ScaffoldError(`${MANIFEST_FILE} schema must be "herd-kit/1"`);
  }
  if (typeof record.templateVersion !== "number") {
    throw new ScaffoldError(`${MANIFEST_FILE} templateVersion must be a number`);
  }
  const options = record.options ?? {};
  if (!options || typeof options !== "object" || Array.isArray(options)) {
    throw new ScaffoldError(`${MANIFEST_FILE} options must be an object`);
  }
  const files = record.files ?? {};
  if (!files || typeof files !== "object" || Array.isArray(files)) {
    throw new ScaffoldError(`${MANIFEST_FILE} files must be an object`);
  }
  for (const [path, hash] of Object.entries(files)) {
    if (typeof hash !== "string") throw new ScaffoldError(`${MANIFEST_FILE} hash for ${path} must be a string`);
  }
  return {
    schema: "herd-kit/1",
    templateVersion: record.templateVersion,
    options: options as UserOptions,
    files: files as Record<string, string>,
  };
}

export function writeManifest(repo: string, manifest: Manifest): string {
  const path = manifestPath(repo);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`);
  return path;
}

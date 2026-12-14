export type TemplateKind = "managed" | "advisory";

export interface ScaffoldOptions {
  branch: string;
  bunVersion: string;
  checkoutVersion: string;
  outDir: string;
  buildCommand: string | null;
  checkCommand: string | null;
  testCommand: string | null;
  nojekyll: boolean;
  vitePort: number | null;
  viteStrictPort: boolean;
  viteHost: boolean;
  chunkSizeWarningLimit: number | null;
  tsTypes: string[];
  includeTests: boolean;
  readmeTitle: string;
  readmeDescription: string;
  playUrl: string | null;
}

/** The hand-edited half of `.herd-kit.json`. Inferred options are never persisted. */
export interface UserOptions {
  branch?: string;
  bunVersion?: string;
  checkoutVersion?: string;
  outDir?: string;
  buildCommand?: string | null;
  checkCommand?: string | null;
  testCommand?: string | null;
  nojekyll?: boolean;
  vitePort?: number | null;
  viteStrictPort?: boolean;
  viteHost?: boolean;
  chunkSizeWarningLimit?: number | null;
  tsTypes?: string[];
  includeTests?: boolean;
  readmeTitle?: string;
  readmeDescription?: string;
  playUrl?: string | null;
}

export interface Manifest {
  schema: "herd-kit/1";
  templateVersion: number;
  options: UserOptions;
  /** Repo-relative path -> sha256 of the bytes last written by `update`. */
  files: Record<string, string>;
}

export type FileStatus = "match" | "missing" | "outdated" | "stale-edit" | "foreign";

export interface FileReport {
  path: string;
  kind: TemplateKind;
  status: FileStatus;
  currentHash: string | null;
  generatedHash: string;
  recordedHash: string | null;
  diff?: string;
}

export interface CheckReport {
  repo: string;
  adopted: boolean;
  templateVersion: number;
  manifestVersion: number | null;
  options: ScaffoldOptions;
  files: FileReport[];
  extraWorkflows: string[];
  warnings: string[];
  ok: boolean;
}

export interface UpdateConflict {
  path: string;
  reason: string;
  diff: string;
}

export interface UpdateResult {
  repo: string;
  ok: boolean;
  wrote: string[];
  skipped: { path: string; reason: string }[];
  conflicts: UpdateConflict[];
  manifestPath: string;
}

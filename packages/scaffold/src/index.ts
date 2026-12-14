export { checkRepo, formatCheckReport, type CheckSettings } from "./check.ts";
export { diffLines } from "./diff.ts";
export { sha256 } from "./hash.ts";
export { manifestPath, readManifest, ScaffoldError, writeManifest } from "./manifest.ts";
export { inferOptions, MANIFEST_FILE, resolveOptions, TEMPLATE_VERSION, titleFromName } from "./options.ts";
export { TEMPLATES, type Template } from "./render.ts";
export type {
  CheckReport,
  FileReport,
  FileStatus,
  Manifest,
  ScaffoldOptions,
  TemplateKind,
  UpdateConflict,
  UpdateResult,
  UserOptions,
} from "./types.ts";
export { formatUpdateResult, updateRepo, type UpdateSettings } from "./update.ts";

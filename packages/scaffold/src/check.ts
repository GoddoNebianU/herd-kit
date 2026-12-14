import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { diffLines } from "./diff.ts";
import { sha256 } from "./hash.ts";
import { readManifest } from "./manifest.ts";
import { resolveOptions, TEMPLATE_VERSION } from "./options.ts";
import { TEMPLATES } from "./render.ts";
import type { CheckReport, FileReport } from "./types.ts";

export interface CheckSettings {
  strict?: boolean;
  includeDiff?: boolean;
}

function readText(path: string): string | null {
  try {
    if (!statSync(path).isFile()) return null;
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

function extraWorkflows(repo: string): string[] {
  const dir = join(repo, ".github/workflows");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => /\.ya?ml$/.test(name))
    .filter((name) => !TEMPLATES.some((template) => template.path === `.github/workflows/${name}`))
    .sort();
}

export function checkRepo(repo: string, settings: CheckSettings = {}): CheckReport {
  const manifest = readManifest(repo);
  const options = resolveOptions(repo, manifest?.options ?? {});
  const warnings: string[] = [];
  const files: FileReport[] = TEMPLATES.map((template) => {
    const expected = template.render(options);
    const generatedHash = sha256(expected);
    const current = readText(join(repo, template.path));
    const currentHash = current === null ? null : sha256(current);
    const recordedHash = manifest?.files[template.path] ?? null;
    let status: FileReport["status"];
    if (current === null) {
      status = "missing";
    } else if (currentHash === generatedHash) {
      status = "match";
    } else if (recordedHash !== null && currentHash === recordedHash) {
      status = "outdated";
    } else if (recordedHash !== null) {
      status = "stale-edit";
    } else {
      status = "foreign";
    }
    if (manifest && manifest.templateVersion !== TEMPLATE_VERSION && status === "match") {
      status = "outdated";
    }
    const report: FileReport = {
      path: template.path,
      kind: template.kind,
      status,
      currentHash,
      generatedHash,
      recordedHash,
    };
    if (settings.includeDiff && current !== null && currentHash !== generatedHash) {
      report.diff = diffLines(current, expected);
    }
    return report;
  });

  if (!manifest) {
    warnings.push(`not adopted: no ${".herd-kit.json"}; this is a read-only survey`);
  } else if (manifest.templateVersion > TEMPLATE_VERSION) {
    warnings.push(
      `manifest templateVersion ${manifest.templateVersion} is newer than this tool (${TEMPLATE_VERSION})`,
    );
  }
  if (!options.buildCommand) warnings.push("package.json has no build script; Pages workflow cannot build");
  if (!existsSync(join(repo, "bun.lock")) && !existsSync(join(repo, "bun.lockb"))) {
    warnings.push("no bun lockfile; `bun install --frozen-lockfile` will fail in CI");
  }

  const managedDrift = files.some((file) => file.kind === "managed" && file.status !== "match");
  const adopted = manifest !== null;
  const ok = adopted ? !managedDrift : !settings.strict;

  return {
    repo,
    adopted,
    templateVersion: TEMPLATE_VERSION,
    manifestVersion: manifest?.templateVersion ?? null,
    options,
    files,
    extraWorkflows: extraWorkflows(repo),
    warnings,
    ok,
  };
}

export function formatCheckReport(report: CheckReport): string {
  const lines = [
    `herd-kit scaffold check ${report.repo}`,
    `adopted: ${report.adopted ? "yes" : "no (survey)"}  templates: v${report.templateVersion}` +
      (report.manifestVersion !== null ? `  manifest: v${report.manifestVersion}` : ""),
    "",
  ];
  const width = Math.max(...report.files.map((file) => file.path.length), 4);
  for (const file of report.files) {
    lines.push(`  ${file.status.padEnd(10)} ${file.path.padEnd(width)}  [${file.kind}]`);
    if (file.diff) lines.push(file.diff.replace(/^/gm, "      "));
  }
  if (report.extraWorkflows.length > 0) {
    lines.push("", `  extra workflows (not managed): ${report.extraWorkflows.join(", ")}`);
  }
  if (report.warnings.length > 0) {
    lines.push("");
    for (const warning of report.warnings) lines.push(`  warning: ${warning}`);
  }
  const drift = report.files.filter((file) => file.status !== "match").length;
  lines.push("", drift === 0 ? "  drift: none" : `  drift: ${drift} file(s) differ from the template`);
  if (!report.adopted && drift > 0) lines.push("  adopt explicitly with `herd-scaffold update --adopt <repo>`");
  return lines.join("\n");
}

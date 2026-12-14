#!/usr/bin/env bun
import { checkRepo, formatCheckReport } from "./check.ts";
import { ScaffoldError } from "./manifest.ts";
import { formatUpdateResult, updateRepo } from "./update.ts";

const USAGE = `herd-scaffold — template generator and drift checker

Usage:
  herd-scaffold check <repo> [--json] [--strict] [--diff]
      Read-only report. Exit 0 when the repo matches, 1 on managed drift.
      An unadopted repo is a survey and exits 0 unless --strict.

  herd-scaffold update <repo> [--dry-run] [--force] [--adopt]
      Writes files only when the last generated hash still matches. On a
      conflict shows a diff and exits 2 without writing anything.
      --force overwrites conflicts; --adopt records never-generated managed
      files as the baseline instead of rewriting them.

The repo manifest is <repo>/.herd-kit.json. Options are inferred from
package.json; explicit overrides live under "options" in that manifest.
`;

export function runCli(argv: string[]): number {
  const [command, repo, ...flags] = argv;
  if (!command || command === "--help" || command === "-h" || command === "help") {
    process.stdout.write(USAGE);
    return command ? 0 : 2;
  }
  if (command !== "check" && command !== "update") {
    process.stderr.write(`unknown command: ${command}\n\n${USAGE}`);
    return 2;
  }
  if (!repo) {
    process.stderr.write(`missing <repo>\n\n${USAGE}`);
    return 2;
  }
  try {
    if (command === "check") {
      const report = checkRepo(repo, {
        strict: flags.includes("--strict"),
        includeDiff: flags.includes("--diff"),
      });
      process.stdout.write(
        flags.includes("--json") ? `${JSON.stringify(report, null, 2)}\n` : `${formatCheckReport(report)}\n`,
      );
      return report.ok ? 0 : 1;
    }
    const result = updateRepo(repo, {
      force: flags.includes("--force"),
      adopt: flags.includes("--adopt"),
      dryRun: flags.includes("--dry-run"),
    });
    process.stdout.write(`${formatUpdateResult(result, flags.includes("--dry-run"))}\n`);
    return result.ok ? 0 : 2;
  } catch (error) {
    if (error instanceof ScaffoldError) {
      process.stderr.write(`herd-scaffold: ${error.message}\n`);
      return 2;
    }
    throw error;
  }
}

if (import.meta.main) process.exit(runCli(process.argv.slice(2)));

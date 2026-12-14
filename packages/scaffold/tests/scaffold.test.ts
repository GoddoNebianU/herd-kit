import { afterEach, describe, expect, test } from "bun:test";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import {
  checkRepo,
  formatCheckReport,
  formatUpdateResult,
  MANIFEST_FILE,
  readManifest,
  resolveOptions,
  ScaffoldError,
  TEMPLATES,
  TEMPLATE_VERSION,
  updateRepo,
  writeManifest,
} from "../src/index.ts";

const CLI = join(import.meta.dir, "..", "src", "cli.ts");
const FIXTURES = join(import.meta.dir, "fixtures");
const created: string[] = [];

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "herd-kit-scaffold-"));
  created.push(dir);
  return dir;
}

function fixture(name: string): string {
  const dir = tempRepo();
  cpSync(join(FIXTURES, name), dir, { recursive: true });
  return dir;
}

function read(dir: string, path: string): string {
  return readFileSync(join(dir, path), "utf8");
}

function snapshot(dir: string): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else files[relative(dir, full)] = readFileSync(full, "utf8");
    }
  };
  walk(dir);
  return files;
}

afterEach(() => {
  for (const dir of created.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("templates", () => {
  test("renders deterministically from inferred options", () => {
    const options = resolveOptions(join(FIXTURES, "clean-repo"));
    expect(options.checkCommand).toBe("bun run check");
    expect(options.testCommand).toBe("bun run test");
    expect(options.buildCommand).toBe("bun run build");
    expect(options.includeTests).toBe(true);

    const ci = TEMPLATES.find((template) => template.path === ".github/workflows/ci.yml")!;
    const pages = TEMPLATES.find((template) => template.path === ".github/workflows/pages.yml")!;
    const first = ci.render(options);
    expect(first).toBe(ci.render(options));
    expect(first).toContain("bun-version: 1.4.5");
    expect(first).toContain("run: bun run check");
    expect(first).toContain("run: bun run test");
    expect(pages.render(options)).not.toContain(".nojekyll");
  });

  test("honours explicit options without forcing one game's choices", () => {
    const repo = join(FIXTURES, "clean-repo");
    const options = resolveOptions(repo, {
      bunVersion: "latest",
      branch: "master",
      nojekyll: true,
      vitePort: 5175,
      viteHost: true,
      chunkSizeWarningLimit: 1800,
      testCommand: null,
    });
    const pages = TEMPLATES.find((template) => template.path === ".github/workflows/pages.yml")!.render(options);
    const ci = TEMPLATES.find((template) => template.path === ".github/workflows/ci.yml")!.render(options);
    const vite = TEMPLATES.find((template) => template.path === "vite.config.ts")!.render(options);
    expect(pages).toContain("branches: [master]");
    expect(pages).toContain("touch dist/.nojekyll");
    expect(pages).not.toContain("name: Test");
    expect(ci).toContain("bun-version: latest");
    expect(vite).toContain("server: { port: 5175, strictPort: true, host: true }");
    expect(vite).toContain("chunkSizeWarningLimit: 1800");
  });
});

describe("update", () => {
  test("scaffolds a clean temp repo and is a no-op the second time", () => {
    const repo = tempRepo();
    writeFileSync(
      join(repo, "package.json"),
      JSON.stringify({
        name: "new-game",
        description: "A brand new game.",
        scripts: { dev: "vite", build: "vite build", test: "bun test" },
      }),
    );
    writeFileSync(join(repo, "bun.lock"), "");

    const result = updateRepo(repo);
    expect(result.ok).toBe(true);
    expect(result.conflicts).toEqual([]);
    for (const template of TEMPLATES) expect(existsSync(join(repo, template.path))).toBe(true);
    expect(read(repo, "README.md")).toContain("# New Game");
    expect(read(repo, "README.md")).toContain("A brand new game.");

    const report = checkRepo(repo);
    expect(report.adopted).toBe(true);
    expect(report.ok).toBe(true);
    expect(report.files.every((file) => file.status === "match")).toBe(true);

    const second = updateRepo(repo);
    expect(second.ok).toBe(true);
    expect(second.wrote).toEqual([]);
  });

  test("refuses to overwrite a file edited after generation", () => {
    const repo = fixture("clean-repo");
    expect(updateRepo(repo).ok).toBe(true);
    const ciPath = join(repo, ".github/workflows/ci.yml");
    const edited = `${readFileSync(ciPath, "utf8")}# local tweak\n`;
    writeFileSync(ciPath, edited);

    const report = checkRepo(repo);
    expect(report.ok).toBe(false);
    expect(report.files.find((file) => file.path === ".github/workflows/ci.yml")?.status).toBe("stale-edit");

    const result = updateRepo(repo);
    expect(result.ok).toBe(false);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]!.path).toBe(".github/workflows/ci.yml");
    expect(result.conflicts[0]!.diff).toContain("local tweak");
    expect(readFileSync(ciPath, "utf8")).toBe(edited);
    expect(formatUpdateResult(result)).toContain("refusing to write");
  });

  test("dry run writes nothing", () => {
    const repo = fixture("clean-repo");
    const before = snapshot(repo);
    const result = updateRepo(repo, { dryRun: true });
    expect(result.ok).toBe(true);
    expect(result.wrote.length).toBeGreaterThan(0);
    expect(snapshot(repo)).toEqual(before);
    expect(existsSync(join(repo, MANIFEST_FILE))).toBe(false);
  });

  test("refuses foreign managed files, adopt baselines them, force overwrites", () => {
    const repo = fixture("drifted-repo");
    const custom = read(repo, "tsconfig.json");
    const refused = updateRepo(repo);
    expect(refused.ok).toBe(false);
    expect(refused.conflicts.some((conflict) => conflict.path === "tsconfig.json")).toBe(true);
    expect(read(repo, "tsconfig.json")).toBe(custom);
    expect(existsSync(join(repo, ".github/workflows/ci.yml"))).toBe(false);

    const adopted = updateRepo(repo, { adopt: true });
    expect(adopted.ok).toBe(true);
    expect(read(repo, "tsconfig.json")).toBe(custom);
    expect(readManifest(repo)!.files["tsconfig.json"]).toBeDefined();
    expect(read(repo, "README.md")).toContain("hand-written README");

    // Baseline adopted, so a normal update may now normalize it.
    const normalized = updateRepo(repo);
    expect(normalized.ok).toBe(true);
    expect(normalized.wrote).toContain("tsconfig.json");
    expect(checkRepo(repo).ok).toBe(true);

    const forcedRepo = fixture("drifted-repo");
    expect(updateRepo(forcedRepo, { force: true }).ok).toBe(true);
    expect(read(forcedRepo, "tsconfig.json")).toContain('"noUnusedLocals": true');
  });

  test("reports an outdated manifest version and heals it", () => {
    const repo = fixture("clean-repo");
    updateRepo(repo);
    const manifest = readManifest(repo)!;
    manifest.templateVersion = TEMPLATE_VERSION - 1;
    writeManifest(repo, manifest);

    const report = checkRepo(repo);
    expect(report.ok).toBe(false);
    expect(report.files.filter((file) => file.status === "outdated")).toHaveLength(TEMPLATES.length);

    const result = updateRepo(repo);
    expect(result.ok).toBe(true);
    expect(result.wrote).toEqual([]);
    expect(readManifest(repo)!.templateVersion).toBe(TEMPLATE_VERSION);
    expect(checkRepo(repo).ok).toBe(true);
  });
});

describe("check", () => {
  test("is read-only", () => {
    const repo = fixture("clean-repo");
    updateRepo(repo);
    const before = snapshot(repo);
    checkRepo(repo, { includeDiff: true, strict: true });
    expect(snapshot(repo)).toEqual(before);
  });

  test("survey of an unadopted repo is informational unless strict", () => {
    const repo = fixture("clean-repo");
    mkdirSync(join(repo, ".github/workflows"), { recursive: true });
    writeFileSync(join(repo, ".github/workflows/deploy.yml"), "name: Deploy\n");

    const survey = checkRepo(repo);
    expect(survey.adopted).toBe(false);
    expect(survey.ok).toBe(true);
    expect(survey.extraWorkflows).toEqual(["deploy.yml"]);
    expect(survey.files.find((file) => file.path === "tsconfig.json")?.status).toBe("missing");
    expect(formatCheckReport(survey)).toContain("extra workflows");

    expect(checkRepo(repo, { strict: true }).ok).toBe(false);
  });

  test("rejects a malformed manifest", () => {
    const repo = tempRepo();
    writeFileSync(join(repo, MANIFEST_FILE), "{}\n");
    expect(() => checkRepo(repo)).toThrow(ScaffoldError);
  });
});

describe("cli", () => {
  function run(...args: string[]) {
    return Bun.spawnSync({ cmd: ["bun", CLI, ...args] });
  }

  test("exit codes: clean 0, drift 1, refusal 2, strict survey 1", () => {
    const clean = fixture("clean-repo");
    expect(run("update", clean).exitCode).toBe(0);
    expect(run("check", clean).exitCode).toBe(0);

    const drifted = fixture("clean-repo");
    expect(run("check", drifted, "--strict").exitCode).toBe(1);
    expect(run("check", drifted).exitCode).toBe(0);

    writeFileSync(join(clean, ".github/workflows/ci.yml"), "# hand edit\n");
    expect(run("check", clean).exitCode).toBe(1);
    expect(run("update", clean).exitCode).toBe(2);

    const broken = tempRepo();
    writeFileSync(join(broken, MANIFEST_FILE), "{}\n");
    const malformed = run("check", broken);
    expect(malformed.exitCode).toBe(2);
    expect(malformed.stderr.toString()).toContain("herd-scaffold:");
  });

  test("check --json emits the full report", () => {
    const repo = fixture("clean-repo");
    run("update", repo);
    const result = run("check", repo, "--json");
    expect(result.exitCode).toBe(0);
    const parsed = JSON.parse(result.stdout.toString());
    expect(parsed.adopted).toBe(true);
    expect(parsed.files).toHaveLength(TEMPLATES.length);
  });
});

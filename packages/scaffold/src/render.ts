import type { ScaffoldOptions, TemplateKind } from "./types.ts";

export interface Template {
  path: string;
  kind: TemplateKind;
  render: (options: ScaffoldOptions) => string;
}

function tsconfig(options: ScaffoldOptions): string {
  const include = ["src"];
  if (options.includeTests) include.push("tests");
  include.push("vite.config.ts");
  return `${JSON.stringify(
    {
      compilerOptions: {
        target: "ES2022",
        module: "ESNext",
        moduleResolution: "Bundler",
        lib: ["ES2022", "DOM", "DOM.Iterable"],
        strict: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
        noFallthroughCasesInSwitch: true,
        noImplicitOverride: true,
        skipLibCheck: true,
        esModuleInterop: true,
        allowSyntheticDefaultImports: true,
        resolveJsonModule: true,
        isolatedModules: true,
        noEmit: true,
        forceConsistentCasingInFileNames: true,
        useDefineForClassFields: true,
        types: options.tsTypes,
      },
      include,
    },
    null,
    2,
  )}\n`;
}

function viteConfig(options: ScaffoldOptions): string {
  const lines = [
    'import { defineConfig } from "vite";',
    "",
    "export default defineConfig({",
    "  // Relative base: the same build works on a GitHub Pages subpath.",
    '  base: "./",',
  ];
  if (options.vitePort !== null) {
    const props = [`port: ${options.vitePort}`];
    if (options.viteStrictPort) props.push("strictPort: true");
    if (options.viteHost) props.push("host: true");
    const block = props.join(", ");
    lines.push(`  server: { ${block} },`);
    lines.push(`  preview: { ${block} },`);
  }
  lines.push("  build: {", '    target: "es2022",');
  if (options.chunkSizeWarningLimit !== null) {
    lines.push(`    chunkSizeWarningLimit: ${options.chunkSizeWarningLimit},`);
  }
  lines.push("  },", "});", "");
  return lines.join("\n");
}

const CHECKOUT = (options: ScaffoldOptions) => `actions/checkout@${options.checkoutVersion}`;

function workflowSteps(options: ScaffoldOptions): string[] {
  const steps = [
    `      - uses: ${CHECKOUT(options)}`,
    "      - uses: oven-sh/setup-bun@v2",
    "        with:",
    `          bun-version: ${options.bunVersion}`,
    "      - run: bun install --frozen-lockfile",
  ];
  if (options.checkCommand) {
    steps.push("      - name: Typecheck", `        run: ${options.checkCommand}`);
  }
  if (options.testCommand) {
    steps.push("      - name: Test", `        run: ${options.testCommand}`);
  }
  return steps;
}

function ciWorkflow(options: ScaffoldOptions): string {
  const lines = [
    "name: CI",
    "",
    "on:",
    "  push:",
    `    branches: [${options.branch}]`,
    "  pull_request:",
    "",
    "permissions:",
    "  contents: read",
    "",
    "jobs:",
    "  check:",
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 15",
    "    steps:",
    ...workflowSteps(options),
  ];
  if (options.buildCommand) {
    lines.push("      - name: Build", `        run: ${options.buildCommand}`);
  }
  lines.push("");
  return lines.join("\n");
}

function pagesWorkflow(options: ScaffoldOptions): string {
  const lines = [
    "name: Deploy to GitHub Pages",
    "",
    "on:",
    "  push:",
    `    branches: [${options.branch}]`,
    "  workflow_dispatch:",
    "",
    "permissions:",
    "  contents: read",
    "  pages: write",
    "  id-token: write",
    "",
    "concurrency:",
    "  group: pages",
    "  cancel-in-progress: false",
    "",
    "jobs:",
    "  build:",
    "    runs-on: ubuntu-latest",
    "    steps:",
    ...workflowSteps(options),
  ];
  if (options.buildCommand) {
    lines.push("      - name: Build", `        run: ${options.buildCommand}`);
  } else {
    lines.push("      # No build script detected in package.json; add one first.");
  }
  if (options.nojekyll) {
    lines.push("      - name: Disable Jekyll", `        run: touch ${options.outDir}/.nojekyll`);
  }
  lines.push(
    "      - uses: actions/configure-pages@v5",
    "      - uses: actions/upload-pages-artifact@v3",
    "        with:",
    `          path: ${options.outDir}`,
    "",
    "  deploy:",
    "    needs: build",
    "    runs-on: ubuntu-latest",
    "    environment:",
    "      name: github-pages",
    "      url: ${{ steps.deployment.outputs.page_url }}",
    "    steps:",
    "      - id: deployment",
    "        uses: actions/deploy-pages@v4",
    "",
  );
  return lines.join("\n");
}

function gitignore(): string {
  return [
    "node_modules/",
    "dist/",
    "coverage/",
    "*.tsbuildinfo",
    ".vite/",
    "*.log",
    ".DS_Store",
    ".env",
    ".env.*",
    "!.env.example",
    "",
  ].join("\n");
}

function readme(options: ScaffoldOptions): string {
  const lines = [
    `# ${options.readmeTitle}`,
    "",
    options.readmeDescription || "Describe the game in one paragraph.",
    "",
  ];
  if (options.playUrl) lines.push(`**Play:** ${options.playUrl}`, "");
  lines.push(
    "## Features",
    "",
    "- ...",
    "",
    "## Controls",
    "",
    "| Action | Input |",
    "| --- | --- |",
    "| ... | ... |",
    "",
    "## Tech stack",
    "",
    "- TypeScript + Vite, built and tested with Bun",
    "",
    "## Quick start",
    "",
    "```sh",
    "bun install",
    "bun run dev",
    "```",
    "",
    "## Tests",
    "",
    "```sh",
    options.testCommand ?? "bun test",
    "```",
    "",
    "## License",
    "",
    "MIT — see [LICENSE](LICENSE).",
    "",
  );
  return lines.join("\n");
}

/**
 * `managed` files are compared and updated by the tool. `advisory` files are
 * only created when absent; an existing README is never overwritten without
 * `--force`.
 */
export const TEMPLATES: readonly Template[] = [
  { path: ".github/workflows/ci.yml", kind: "managed", render: ciWorkflow },
  { path: ".github/workflows/pages.yml", kind: "managed", render: pagesWorkflow },
  { path: "tsconfig.json", kind: "managed", render: tsconfig },
  { path: "vite.config.ts", kind: "managed", render: viteConfig },
  { path: ".gitignore", kind: "managed", render: gitignore },
  { path: "README.md", kind: "advisory", render: readme },
];

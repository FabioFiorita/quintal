import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { agentTextProblems, rootAgentsBudget, tableRowBudget } from "./agent-text.ts";

let root: string;

function write(path: string, text: string) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

const goodAgents = [
  "# Demo",
  "",
  "- Thin routes: `apps/demo/web/src/routes/index.tsx` in `apps/<product>/<part>`.",
  "- Run `pnpm lint`, `pnpm install --frozen-lockfile` and `pnpm --filter @demo/web run test`.",
  "",
  "```sh",
  "pnpm not-checked-in-fenced-blocks apps/not/checked.ts",
  "```",
  "",
].join("\n");

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "quintal-agent-text-"));
  write("package.json", JSON.stringify({ name: "demo", scripts: { lint: "oxlint" } }));
  write("pnpm-workspace.yaml", "packages:\n  - apps/*/*\n  - tooling\n\ncatalog:\n  zod: 4.0.0\n");
  write(
    "apps/demo/web/package.json",
    JSON.stringify({ name: "@demo/web", scripts: { test: "x" } }),
  );
  write("apps/demo/web/src/routes/index.tsx", "");
  write("tooling/package.json", JSON.stringify({ name: "@demo/tooling" }));
  write("AGENTS.md", goodAgents);
  write("apps/demo/AGENTS.md", "Verify with `pnpm --filter @demo/web test`.\n");
  write(".agents/skills/verify-web/SKILL.md", "Start with `apps/demo/web/src/routes/`.\n");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("agentTextProblems", () => {
  it("passes paths that exist, placeholders that match and scripts that exist", () => {
    expect(agentTextProblems(root)).toEqual([]);
  });

  it("fails a dead path and says where the pattern should point", () => {
    write("AGENTS.md", `${goodAgents}- Thin routes: \`apps/hello/web/src/routes/index.tsx\`.\n`);
    expect(agentTextProblems(root)).toEqual([
      expect.stringMatching(
        /^AGENTS\.md:\d+ names `apps\/hello\/web\/src\/routes\/index\.tsx`, which doesn't exist\..+delete the line\.$/,
      ),
    ]);
  });

  it("fails a placeholder path that matches nothing, in a skill", () => {
    write(".agents/skills/verify-web/SKILL.md", "Add `apps/<product>/desktop/<app>.ts`.\n");
    expect(agentTextProblems(root)).toEqual([
      expect.stringContaining(".agents/skills/verify-web/SKILL.md:1 names `apps/<product>/desktop"),
    ]);
  });

  it("fails a pnpm script that no package.json has", () => {
    write("apps/demo/AGENTS.md", "Run `pnpm does-not-exist`.\n");
    expect(agentTextProblems(root)).toEqual([
      expect.stringMatching(
        /^apps\/demo\/AGENTS\.md:1 runs `pnpm does-not-exist`, but the root package\.json has no "does-not-exist" script\..+pnpm exec/,
      ),
    ]);
  });

  it("fails a script missing from the filtered package and a filter naming no package", () => {
    write(
      "apps/demo/AGENTS.md",
      "Run `pnpm --filter @demo/web build` and `pnpm --filter @demo/nope exec vitest`.\n",
    );
    expect(agentTextProblems(root)).toEqual([
      expect.stringContaining(`@demo/web's package.json has no "build" script`),
      expect.stringContaining("no workspace package is named @demo/nope"),
    ]);
  });

  it("finds a pnpm script after another command in the same span", () => {
    write("apps/demo/AGENTS.md", "Run `secret pipe KEY -- pnpm wrangler secret put KEY`.\n");
    expect(agentTextProblems(root)).toEqual([
      expect.stringContaining('the root package.json has no "wrangler" script'),
    ]);
  });

  it("fails a root AGENTS.md over its byte budget, and only the root one", () => {
    const filler = `${"x".repeat(99)}\n`.repeat(Math.ceil(rootAgentsBudget / 100));
    write("AGENTS.md", `${goodAgents}${filler}`);
    write("apps/demo/AGENTS.md", filler);
    expect(agentTextProblems(root)).toEqual([
      expect.stringMatching(/^AGENTS\.md is \d+ bytes, over its 6656-byte budget\./),
    ]);
  });

  it("fails a table whose rows oxfmt pads past the limit, once per file", () => {
    const row = (cell: string) => `| Today | ${cell.padEnd(tableRowBudget)} |`;
    write(
      ".agents/skills/verify-web/SKILL.md",
      ["| Screen | Check |", "| --- | --- |", row("short"), row("long"), ""].join("\n"),
    );
    expect(agentTextProblems(root)).toEqual([
      expect.stringMatching(
        /^\.agents\/skills\/verify-web\/SKILL\.md:3 starts a table with rows over 300 characters\./,
      ),
    ]);
  });

  it("passes on this repository", () => {
    expect(agentTextProblems(resolve(import.meta.dirname, "../.."))).toEqual([]);
  });
});

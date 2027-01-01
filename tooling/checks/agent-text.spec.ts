import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { agentTextProblems } from "./agent-text.ts";

let root: string;

function write(path: string, text: string) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

const goodAgents = [
  "# Demo",
  "",
  "- Thin routes, in `apps/<product>/<part>`. Run `node apps/demo/web/src/routes/index.tsx`.",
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
  write(".agents/skills/verify/SKILL.md", "Start with `apps/demo/web/src/routes/`.\n");
  symlinkSync("AGENTS.md", join(root, "CLAUDE.md"));
  symlinkSync("AGENTS.md", join(root, "apps/demo/CLAUDE.md"));
  mkdirSync(join(root, ".claude"));
  symlinkSync("../.agents/skills", join(root, ".claude/skills"));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("agentTextProblems", () => {
  it("fails an AGENTS.md that Claude can't see", () => {
    rmSync(join(root, "apps/demo/CLAUDE.md"));
    expect(agentTextProblems(root)).toEqual([
      expect.stringMatching(
        /^apps\/demo\/AGENTS\.md has no apps\/demo\/CLAUDE\.md linking to it, .+ln -s AGENTS\.md/,
      ),
    ]);
  });

  it("fails skills that Claude can't see", () => {
    rmSync(join(root, ".claude/skills"));
    expect(agentTextProblems(root)).toEqual([
      expect.stringContaining("ln -s ../.agents/skills .claude/skills"),
    ]);
  });

  it("fails a link to a file or a heading that isn't there", () => {
    const readme = "# Demo\n\n[A](apps/demo/AGENTS.md) [B](#demo) [C](https://x.test/a) ";
    write("README.md", `${readme}\n\n\`\`\`md\n[D](gone.md)\n\`\`\`\n`);
    expect(agentTextProblems(root)).toEqual([]);
    write("README.md", `${readme}[D](apps/demo/gone.ts) [E](AGENTS.md#gone)\n`);
    expect(agentTextProblems(root)).toEqual([
      expect.stringMatching(/^README\.md:3 links to apps\/demo\/gone\.ts, which doesn't exist/),
      expect.stringMatching(/^README\.md:3 links to AGENTS\.md#gone, .*no such heading/),
    ]);
  });

  it("fails a dead path in a folder or a command", () => {
    write("AGENTS.md", `${goodAgents}- Run \`node apps/hello/index.ts\`, in \`apps/hello\`.\n`);
    expect(agentTextProblems(root)).toEqual([
      expect.stringMatching(/^AGENTS\.md:\d+ names `apps\/hello\/index\.ts` \(in .+doesn't exist/),
      expect.stringMatching(/^AGENTS\.md:\d+ names `apps\/hello`, which doesn't exist/),
    ]);
  });

  it("fails a line that says where a source file is", () => {
    write(
      "apps/demo/AGENTS.md",
      "[Routes](web/src/routes/index.tsx), `index.tsx`, [all](../../AGENTS.md)\n",
    );
    expect(agentTextProblems(root)).toEqual([
      expect.stringMatching(/^apps\/demo\/AGENTS\.md:1 says where index\.tsx is/),
      expect.stringMatching(/^apps\/demo\/AGENTS\.md:1 says where web\/src\/routes\/index\.tsx is/),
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
});

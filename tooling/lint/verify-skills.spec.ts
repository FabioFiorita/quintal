import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { verifySkillProblems } from "./verify-skills.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));

test("a verify skill for one product fails and says where its setup goes", () => {
  expect(
    verifySkillProblems([
      ".agents/skills/verify-web/SKILL.md",
      ".agents/skills/verify-web/demo.ts",
      ".agents/skills/verify-demo-web/SKILL.md",
      ".agents/skills/ui-review/SKILL.md",
      "apps/demo/web/package.json",
    ]),
  ).toEqual([
    expect.stringMatching(
      /^\.agents\/skills\/verify-demo-web isn't a surface's verify skill\. .+one skill per surface \(verify-web, verify-site, verify-desktop, verify-mobile\).+--app.+verify-<surface>\/<product>\.ts/,
    ),
  ]);
});

test("a product surface without its verify config fails and names the file to add", () => {
  expect(
    verifySkillProblems([
      ".agents/skills/verify-mobile/tastik.ts",
      "apps/tastik/mobile/package.json",
      "apps/demo/mobile/package.json",
      "apps/demo/server/package.json",
      "apps/.lint-snippet-a1b2c3/web/index.ts",
    ]),
  ).toEqual([
    "apps/demo/mobile has no .agents/skills/verify-mobile/demo.ts, so verify-mobile --app demo can't check it. Add the app's config there and list it in .agents/skills/verify-mobile/cli.ts.",
  ]);
});

test("the repository's verify skills are one per surface and cover every product surface", () => {
  const paths = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps", ".agents/skills"],
    { cwd: root, encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean);
  expect(verifySkillProblems(paths)).toEqual([]);
});

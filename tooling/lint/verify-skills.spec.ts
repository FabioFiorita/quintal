import { expect, test } from "vitest";
import { verifySkillProblems } from "./verify-skills.ts";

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
      /^\.agents\/skills\/verify-demo-web isn't a surface's verify skill\. .+one skill per surface \(verify-web, verify-site, verify-desktop, verify-mobile, verify-server\).+--app.+verify-<surface>\/<product>\.ts/,
    ),
  ]);
});

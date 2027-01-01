import { expect, test } from "vitest";
import { verifySkillProblems } from "./verify-skills.ts";

test("one skill verifies every product, and a new surface can't be left out of it", () => {
  expect(
    verifySkillProblems([
      ".agents/skills/verify/SKILL.md",
      ".agents/skills/verify/web/demo.ts",
      ".agents/skills/verify-demo-web/SKILL.md",
      ".agents/skills/release/SKILL.md",
      "apps/demo/web/package.json",
      "apps/demo/mobile/package.json",
      "apps/demo/client/package.json",
    ]),
  ).toEqual([
    expect.stringMatching(/^\.agents\/skills\/verify-demo-web is a second verify skill/),
    expect.stringContaining(".agents/skills/verify/mobile/demo.ts"),
  ]);
});

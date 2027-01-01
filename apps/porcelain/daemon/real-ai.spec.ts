import { expect, test } from "vitest";
import { changes, score } from "./real-ai-changes.ts";

test.each(changes)("$id tells a planted mistake from a false alert", ({ planted }) => {
  const at = { why: "Compared both.", line: 1 };
  const right = planted.map(({ example, paths }) => ({ ...at, text: example, path: paths[0]! }));
  const wrong = { ...at, text: "The project has no licence.", path: "src/routes/index.ts" };
  expect(score(planted, [...right, wrong])).toEqual({
    found: planted,
    missed: [],
    falseAlerts: [wrong],
  });
  expect(score(planted, [wrong]).missed).toEqual(planted);
});

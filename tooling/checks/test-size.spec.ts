import { expect, test } from "vitest";
import { testSizeProblems } from "./test-size.ts";

const list = "apps/tastik/client/src/lists";
const files = (tests: number) => [
  { path: `${list}/order.ts`, lines: 100 },
  { path: `${list}/locales/en.ts`, lines: 900 },
  { path: `${list}/order.spec.ts`, lines: tests },
  { path: `${list}/adapters/testing.ts`, lines: 10 },
];

test("refuses more test lines than the package's limit, and says what to delete", () => {
  expect(testSizeProblems(files(60), { "apps/tastik/client": 0.6 })).toEqual([
    expect.stringMatching(/apps\/tastik\/client has 70 lines .+ 10 more .+order\.spec\.ts \(60\)/),
    expect.stringContaining("Delete tests"),
  ]);
});

test("accepts a package within its limit, or within half its code when it has none", () => {
  expect(testSizeProblems(files(50), { "apps/tastik/client": 0.6 })).toEqual([]);
  expect(testSizeProblems(files(40), {})).toEqual([]);
});

import { expect, test } from "vitest";
import { fileRows, filesFound, reviewedRows } from "./files.ts";

const paths = [
  "README.md",
  "apps/crew/page10.ts",
  "apps/crew/page2.ts",
  "apps/crew/test/page.ts",
  "apps/index.ts",
  "button/readme.md",
  "src/button.ts",
];

test("a folder comes before the files beside it and shows what it has once opened", () => {
  const shown = (...opened: string[]) =>
    fileRows("one", paths, new Set(opened.map((path) => `files one ${path}`))).map(
      ({ name, depth }) => `${depth} ${name}`,
    );
  expect(shown()).toEqual(["0 apps", "0 button", "0 src", "0 README.md"]);
  expect(shown("apps", "apps/crew")).toEqual([
    "0 apps",
    "1 crew",
    "2 test",
    "2 page2.ts",
    "2 page10.ts",
    "1 index.ts",
    "0 button",
    "0 src",
    "0 README.md",
  ]);
});

test("a reviewed folder opens with its path to the code joined in one row", () => {
  const folder = "packages/apps/crew";
  const code = ["web/src/pages/one.ts", "web/src/pages/two.ts", "shared/rules.ts"];
  const tree = {
    paths: [],
    reviewed: [{ folder, paths: code.map((path) => `${folder}/${path}`) }],
  };
  const shown = (...opened: string[]) =>
    reviewedRows("one", tree, new Set(opened.map((path) => `reviewed one ${path}`))).map(
      ({ name, depth }) => `${depth} ${name}`,
    );
  expect(shown()).toEqual(["0 crew"]);
  expect(shown(folder, `${folder}/web/src/pages`)).toEqual([
    "0 crew",
    "1 shared",
    "1 web/src/pages",
    "2 one.ts",
    "2 two.ts",
  ]);
  expect(reviewedRows("one", { paths: [] }, new Set())).toEqual([]);
});

test("a search finds the files with that name before the ones in a folder with it", () => {
  expect(filesFound(paths, "button")).toEqual(["src/button.ts", "button/readme.md"]);
  expect(filesFound(paths, "Crew 10")).toEqual(["apps/crew/page10.ts"]);
});

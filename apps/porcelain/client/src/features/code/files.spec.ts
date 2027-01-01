import { expect, test } from "vitest";
import { fileRows, filesFound } from "./files.ts";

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

test("a search finds the files with that name before the ones in a folder with it", () => {
  expect(filesFound(paths, "button")).toEqual(["src/button.ts", "button/readme.md"]);
  expect(filesFound(paths, "Crew 10")).toEqual(["apps/crew/page10.ts"]);
});

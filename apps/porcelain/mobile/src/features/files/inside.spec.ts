import { expect, test } from "vitest";
import { inside } from "./inside.ts";

test("a folder lists its own folders and files, and nothing from a folder with a longer name", () => {
  const paths = [
    "README.md",
    "src/a.ts",
    "src/seats/hold.ts",
    "src/seats/store.ts",
    "src-old/b.ts",
  ];
  expect(inside(paths, "")).toEqual({ folders: ["src", "src-old"], files: ["README.md"] });
  expect(inside(paths, "src")).toEqual({ folders: ["seats"], files: ["src/a.ts"] });
});

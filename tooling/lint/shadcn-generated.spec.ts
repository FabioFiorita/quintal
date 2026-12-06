import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, test } from "vitest";
import {
  hashOf,
  shadcnAddMessage,
  shadcnAddRuns,
  shadcnMessage,
  shadcnPlacementMessage,
  shadcnProblems,
} from "./shadcn-generated.ts";

const repository = fileURLToPath(new URL("../..", import.meta.url));
const button = 'export function Button() {\n  return <button type="button" />;\n}\n';
let root: string;

function write(path: string, source: string) {
  mkdirSync(join(root, path, ".."), { recursive: true });
  writeFileSync(join(root, path), source);
}

function record(files: Record<string, string>) {
  write("packages/ui/shadcn.lock.json", JSON.stringify(files));
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "quintal-shadcn-"));
  write("packages/ui/src/ui/shadcn/button.tsx", button);
  record({ "button.tsx": hashOf(button) });
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test("files the shadcn CLI wrote and the record lists pass", () => {
  expect(shadcnProblems(root)).toEqual([]);
});

test("a hand-written component in the shadcn folder fails", () => {
  write("packages/ui/src/ui/shadcn/board.tsx", "export function Board() {}\n");
  expect(shadcnProblems(root)).toEqual([
    `packages/ui/src/ui/shadcn/board.tsx isn't in packages/ui/shadcn.lock.json. ${shadcnMessage}`,
  ]);
});

test("a hand edit to a generated component fails", () => {
  write("packages/ui/src/ui/shadcn/button.tsx", button.replace("button", "button data-x"));
  expect(shadcnProblems(root)).toEqual([
    expect.stringMatching(
      /^packages\/ui\/src\/ui\/shadcn\/button\.tsx differs from what the shadcn CLI wrote/,
    ),
  ]);
});

test("folders and files other than .tsx in the shadcn folder fail", () => {
  write("packages/ui/src/ui/shadcn/parts/board.tsx", "export function Board() {}\n");
  write("packages/ui/src/ui/shadcn/board.css", ".board {}\n");
  expect(shadcnProblems(root)).toEqual([
    expect.stringMatching(/shadcn\/board\.css isn't a \.tsx file\./),
    expect.stringMatching(/shadcn\/parts is a folder\. src\/ui\/shadcn holds only files/),
  ]);
});

test("a shadcn folder or record in an app fails, so no app keeps its own copy", () => {
  write("apps/tastik/web/src/ui/shadcn/fake.tsx", button);
  write("apps/tastik/site/shadcn.lock.json", JSON.stringify({ "button.tsx": hashOf(button) }));
  expect(shadcnProblems(root)).toEqual([
    `apps/tastik/site/shadcn.lock.json is outside packages/ui. ${shadcnPlacementMessage}`,
    `apps/tastik/web/src/ui/shadcn is outside packages/ui. ${shadcnPlacementMessage}`,
  ]);
  expect(shadcnPlacementMessage).toContain("pnpm shadcn:add <component>");
});

test("a shadcn folder in another shared package fails", () => {
  write("packages/auth/src/ui/shadcn/button.tsx", button);
  expect(shadcnProblems(root)).toEqual([
    `packages/auth/src/ui/shadcn is outside packages/ui. ${shadcnPlacementMessage}`,
  ]);
});

test("a record entry for a removed component fails", () => {
  record({ "button.tsx": hashOf(button), "card.tsx": hashOf("") });
  expect(shadcnProblems(root)).toEqual([
    "packages/ui/shadcn.lock.json lists card.tsx, which isn't in packages/ui/src/ui/shadcn. Remove its entry when you remove a shadcn component.",
  ]);
});

test("pnpm shadcn:add runs shadcn components as they are and registry items into the shadcn folder", () => {
  expect(shadcnAddRuns(["button", "alert-dialog"], ["@svgl"])).toEqual([
    ["button", "alert-dialog"],
  ]);
  expect(shadcnAddRuns(["button", "@svgl/apple", "@svgl/google"], ["@svgl"])).toEqual([
    ["button"],
    ["@svgl/apple", "@svgl/google", "--path", "src/ui/shadcn"],
  ]);
});

test.each([
  "ui/button",
  "../button",
  "@svgl/../apple",
  "@svgl/apple/dark",
  "@other/apple",
  "Button",
])(
  "pnpm shadcn:add refuses %s, which isn't a component or a registered registry item",
  (component) => {
    expect(() => shadcnAddRuns([component], ["@svgl"])).toThrow(
      `${component} isn't a shadcn component or a registered registry item. ${shadcnAddMessage}`,
    );
  },
);

test("Quintal's shadcn folders hold only what the shadcn CLI wrote", () => {
  expect(shadcnProblems(repository)).toEqual([]);
});

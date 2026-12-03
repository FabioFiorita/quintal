import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, test } from "vitest";
import { hashOf, shadcnMessage, shadcnProblems } from "./shadcn-generated.ts";

const repository = fileURLToPath(new URL("../..", import.meta.url));
const button = 'export function Button() {\n  return <button type="button" />;\n}\n';
let root: string;

function write(path: string, source: string) {
  mkdirSync(join(root, path, ".."), { recursive: true });
  writeFileSync(join(root, path), source);
}

function record(files: Record<string, string>) {
  write("apps/demo/web/shadcn.lock.json", JSON.stringify(files));
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "quintal-shadcn-"));
  write("apps/demo/web/src/ui/shadcn/button.tsx", button);
  record({ "button.tsx": hashOf(button) });
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test("files the shadcn CLI wrote and the record lists pass", () => {
  expect(shadcnProblems(root)).toEqual([]);
});

test("a hand-written component in the shadcn folder fails", () => {
  write("apps/demo/web/src/ui/shadcn/board.tsx", "export function Board() {}\n");
  expect(shadcnProblems(root)).toEqual([
    `apps/demo/web/src/ui/shadcn/board.tsx isn't in apps/demo/web/shadcn.lock.json. ${shadcnMessage}`,
  ]);
});

test("a hand edit to a generated component fails", () => {
  write("apps/demo/web/src/ui/shadcn/button.tsx", button.replace("button", "button data-x"));
  expect(shadcnProblems(root)).toEqual([
    expect.stringMatching(
      /^apps\/demo\/web\/src\/ui\/shadcn\/button\.tsx differs from what the shadcn CLI wrote/,
    ),
  ]);
});

test("folders and files other than .tsx in the shadcn folder fail", () => {
  write("apps/demo/web/src/ui/shadcn/parts/board.tsx", "export function Board() {}\n");
  write("apps/demo/web/src/ui/shadcn/board.css", ".board {}\n");
  expect(shadcnProblems(root)).toEqual([
    expect.stringMatching(/shadcn\/board\.css isn't a \.tsx file\./),
    expect.stringMatching(/shadcn\/parts is a folder\. src\/ui\/shadcn holds only files/),
  ]);
});

test("a shadcn folder in a shared package needs a record too", () => {
  write("packages/ui/src/ui/shadcn/button.tsx", button);
  expect(shadcnProblems(root)).toEqual([
    `packages/ui/src/ui/shadcn/button.tsx isn't in packages/ui/shadcn.lock.json. ${shadcnMessage}`,
  ]);
});

test("a record entry for a removed component fails", () => {
  record({ "button.tsx": hashOf(button), "card.tsx": hashOf("") });
  expect(shadcnProblems(root)).toEqual([
    "apps/demo/web/shadcn.lock.json lists card.tsx, which isn't in apps/demo/web/src/ui/shadcn. Remove its entry when you remove a shadcn component.",
  ]);
});

test("Quintal's shadcn folders hold only what the shadcn CLI wrote", () => {
  expect(shadcnProblems(repository)).toEqual([]);
});

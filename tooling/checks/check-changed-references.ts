import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";

export interface Reference {
  readonly from: string;
  readonly to: string;
}

const path = "(\\.{1,2}/|tooling/)[A-Za-z0-9_./-]+\\.(ts|js|json)";

function reference(from: string, to: string): Reference {
  return { from, to: to.startsWith(".") ? posix.join(posix.dirname(from), to) : to };
}

export function checkReferences(
  manifest: string,
  scripts: Readonly<Record<string, string>>,
): Reference[] {
  const run = new Set(["typecheck", "test"]);
  for (const name of run) {
    for (const [, called = ""] of (scripts[name] ?? "").matchAll(/\bpnpm (?:run )?([\w:-]+)/g))
      if (called in scripts) run.add(called);
  }
  return [...run]
    .flatMap((name) => [...(scripts[name] ?? "").matchAll(new RegExp(path, "g"))])
    .map(([to]) => reference(manifest, to));
}

function sourceReferences(root: string) {
  const files = ["apps", "packages", "tooling", ":!*/package.json", ":!*.md"];
  return execFileSync("git", ["grep", "--untracked", "-zoE", path, "--", ...files], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [from = "", to = ""] = line.split("\0");
      return reference(from, to);
    });
}

export function readReferences(root: string, packages: readonly string[]) {
  const scriptReferences = packages.flatMap((directory) => {
    const manifest = posix.join(directory, "package.json");
    const { scripts = {} } = JSON.parse(readFileSync(join(root, manifest), "utf8")) as {
      scripts?: Record<string, string>;
    };
    return checkReferences(manifest, scripts);
  });
  return [...sourceReferences(root), ...scriptReferences].filter(({ to }) =>
    to.startsWith("tooling/"),
  );
}

export function usersOf(file: string, references: readonly Reference[]) {
  const users = new Set([file]);
  for (const used of users) {
    for (const { from, to } of references) if (to === used) users.add(from);
  }
  users.delete(file);
  return [...users];
}

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, globSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

export const shadcnFolder = "src/ui/shadcn";
export const recordFile = "shadcn.lock.json";
const partFolders = ["apps/*/*", "packages/*"];

export const shadcnMessage = `${shadcnFolder} holds only files the shadcn CLI wrote, formatted by pnpm format, because the lint rules that disagree with shadcn's output and the React Compiler skip that folder, so code written by hand there goes unchecked. Put your own components in src/ui/ beside it. To add a shadcn component, or to take shadcn's latest version of one, run pnpm shadcn:add <part folder> <component> [--overwrite], which runs the shadcn CLI, formats what it wrote and records each file's hash in ${recordFile}.`;

type ShadcnRecord = Readonly<{ [file: string]: string }>;

export function hashOf(source: string | Buffer) {
  return createHash("sha256").update(source).digest("hex");
}

function readRecord(part: string): ShadcnRecord {
  const path = join(part, recordFile);
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as ShadcnRecord) : {};
}

function writeRecord(part: string, record: ShadcnRecord) {
  const sorted = Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(join(part, recordFile), `${JSON.stringify(sorted, null, 2)}\n`);
}

function folderHashes(part: string) {
  const folder = join(part, shadcnFolder);
  if (!existsSync(folder)) return new Map<string, string | null>();
  return new Map(
    readdirSync(folder)
      .sort()
      .map((name) => {
        const path = join(folder, name);
        return [name, statSync(path).isFile() ? hashOf(readFileSync(path)) : null] as const;
      }),
  );
}

export function shadcnProblems(root: string): string[] {
  const parts = globSync(
    partFolders.flatMap((part) => [`${part}/${shadcnFolder}`, `${part}/${recordFile}`]),
    { cwd: root },
  ).map((path) => path.replace(`/${shadcnFolder}`, "").replace(`/${recordFile}`, ""));
  const problems: string[] = [];
  for (const part of [...new Set(parts)].sort()) {
    const record = readRecord(join(root, part));
    const files = folderHashes(join(root, part));
    for (const [name, hash] of files) {
      const path = `${part}/${shadcnFolder}/${name}`;
      if (hash === null) problems.push(`${path} is a folder. ${shadcnMessage}`);
      else if (!name.endsWith(".tsx")) problems.push(`${path} isn't a .tsx file. ${shadcnMessage}`);
      else if (!(name in record))
        problems.push(`${path} isn't in ${part}/${recordFile}. ${shadcnMessage}`);
      else if (record[name] !== hash)
        problems.push(
          `${path} differs from what the shadcn CLI wrote, recorded in ${part}/${recordFile}. ${shadcnMessage}`,
        );
    }
    for (const name of Object.keys(record)) {
      if (!files.has(name))
        problems.push(
          `${part}/${recordFile} lists ${name}, which isn't in ${part}/${shadcnFolder}. Remove its entry when you remove a shadcn component.`,
        );
    }
  }
  return problems;
}

function add(root: string, part: string, components: string[], overwrite: boolean) {
  const directory = resolve(root, part);
  if (!existsSync(join(directory, "components.json")))
    throw new Error(`${part} has no components.json. Pass the part folder, like apps/tastik/web.`);
  const before = folderHashes(directory);
  execFileSync(
    "pnpm",
    ["exec", "shadcn", "add", ...components, "--yes", ...(overwrite ? ["--overwrite"] : [])],
    { cwd: directory, stdio: "inherit" },
  );
  const written = [...folderHashes(directory)]
    .filter(([name, hash]) => hash !== null && before.get(name) !== hash)
    .map(([name]) => name);
  if (written.length > 0) {
    execFileSync(
      join(root, "node_modules/.bin/oxfmt"),
      written.map((name) => join(directory, shadcnFolder, name)),
      { cwd: root, stdio: "inherit" },
    );
  }
  const after = folderHashes(directory);
  const recorded = Object.fromEntries(written.map((name) => [name, after.get(name) ?? ""]));
  writeRecord(directory, { ...readRecord(directory), ...recorded });
  console.log(
    written.length > 0
      ? `Recorded what the shadcn CLI wrote: ${written.join(", ")}.`
      : "The shadcn CLI changed no file, so the record stays as it was.",
  );
}

if (import.meta.main) {
  const root = resolve(import.meta.dirname, "../..");
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { overwrite: { type: "boolean", default: false } },
  });
  const [command, part, ...components] = positionals;
  if (command === "add") {
    if (!part || components.length === 0)
      throw new Error("Use pnpm shadcn:add <part folder> <component...> [--overwrite].");
    add(root, part, components, values.overwrite);
  } else {
    const problems = shadcnProblems(root);
    for (const problem of problems) console.error(problem);
    if (problems.length > 0) process.exitCode = 1;
  }
}

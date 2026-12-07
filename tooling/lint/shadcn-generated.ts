import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, globSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

export const shadcnFolder = "src/ui/shadcn";
export const recordFile = "shadcn.lock.json";
export const shadcnPart = "packages/ui";
const partFolders = ["apps/*/*", "packages/*"];

export const shadcnMessage = `${shadcnFolder} holds only files the shadcn CLI wrote, formatted by pnpm format, because the lint rules that disagree with shadcn's output and the React Compiler skip that folder, so code written by hand there goes unchecked. Put your own components in the app's src/ui/. To add a shadcn component or a registry item like @svgl/apple, or to take the latest version of one, run pnpm shadcn:add <component|@registry/item> [--overwrite], which runs the shadcn CLI in ${shadcnPart}, formats what it wrote and records each file's hash in ${shadcnPart}/${recordFile}.`;

export const shadcnPlacementMessage = `shadcn components live only in ${shadcnPart}/${shadcnFolder}, recorded in ${shadcnPart}/${recordFile}, and web apps import them from @quintal/ui/shadcn/<component>, so every web app and site renders the same version and no copy drifts. Delete this copy, import the component from @quintal/ui/shadcn/<component>, and add one that is missing with pnpm shadcn:add <component>.`;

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
    if (part !== shadcnPart) {
      for (const path of [`${part}/${shadcnFolder}`, `${part}/${recordFile}`])
        if (existsSync(join(root, path)))
          problems.push(`${path} is outside ${shadcnPart}. ${shadcnPlacementMessage}`);
      continue;
    }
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

export const shadcnAddMessage = `pnpm shadcn:add takes shadcn component names, like button, or items from a registry named in ${shadcnPart}/components.json, like @svgl/apple, and writes every file to ${shadcnPart}/${shadcnFolder}, which web apps import from @quintal/ui/shadcn/<file>. Run pnpm shadcn:add <component|@registry/item>, and register a new registry under "registries" in ${shadcnPart}/components.json first.`;

const componentName = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const registryItem = /^(@[a-z0-9]+(?:-[a-z0-9]+)*)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export function shadcnAddRuns(components: readonly string[], registries: readonly string[]) {
  const plain: string[] = [];
  const scoped: string[] = [];
  for (const component of components) {
    const registry = registryItem.exec(component)?.[1];
    if (registry && registries.includes(registry)) scoped.push(component);
    else if (componentName.test(component)) plain.push(component);
    else
      throw new Error(
        `${component} isn't a shadcn component or a registered registry item. ${shadcnAddMessage}`,
      );
  }
  return [
    ...(plain.length > 0 ? [plain] : []),
    ...(scoped.length > 0 ? [[...scoped, "--path", shadcnFolder]] : []),
  ];
}

function add(root: string, components: string[], overwrite: boolean) {
  const directory = resolve(root, shadcnPart);
  const { registries = {} } = JSON.parse(
    readFileSync(join(directory, "components.json"), "utf8"),
  ) as { registries?: Record<string, unknown> };
  const runs = shadcnAddRuns(components, Object.keys(registries));
  const before = folderHashes(directory);
  for (const run of runs)
    execFileSync(
      "pnpm",
      ["exec", "shadcn", "add", ...run, "--yes", ...(overwrite ? ["--overwrite"] : [])],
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
  const [command, ...components] = positionals;
  if (command === "add") {
    if (components.length === 0)
      throw new Error("Use pnpm shadcn:add <component|@registry/item...> [--overwrite].");
    add(root, components, values.overwrite);
  } else {
    const problems = shadcnProblems(root);
    for (const problem of problems) console.error(problem);
    if (problems.length > 0) process.exitCode = 1;
  }
}

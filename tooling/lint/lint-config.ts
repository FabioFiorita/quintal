import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { matchesGlob } from "node:path";
import { pathToFileURL } from "node:url";

interface Block {
  files: string[];
  excludeFiles?: string[];
  jsPlugins?: string[];
  rules?: Record<string, unknown>;
}

export interface LintConfig {
  jsPlugins?: string[];
  rules?: Record<string, unknown>;
  overrides: Block[];
}

/** `a/{b,c}/d` is two globs. Checked apart, one misspelled name can't hide behind the others. */
export function expandBraces(glob: string): string[] {
  const braces = /\{([^{}]*)\}/.exec(glob);
  if (!braces) return [glob];
  const [whole, choices = ""] = braces;
  return choices.split(",").flatMap((choice) => expandBraces(glob.replace(whole, () => choice)));
}

/** The part of a glob that names something: the folder, or the file when the glob names one. */
function namedPart(glob: string) {
  const parts = glob.split("/");
  if (!parts.at(-1)!.includes("*")) return glob;
  const firstWildcard = parts.indexOf("**");
  return `${parts.slice(0, firstWildcard === -1 ? -1 : firstWildcard).join("/")}/**`;
}

const listed = (block: Block) => [...block.files, ...(block.excludeFiles ?? [])];

export function missingFolders(config: LintConfig, paths: readonly string[]) {
  const named = new Set(config.overrides.flatMap(listed).flatMap(expandBraces).map(namedPart));
  return [...named]
    .filter((part) => part !== "/**" && !paths.some((path) => matchesGlob(path, part)))
    .map(
      (part) =>
        `.oxlintrc.json names ${part}, but no file is there, so the rule covers nothing. Fix the spelling, or remove the name.`,
    );
}

function restrictedNames(setting: unknown): string[] {
  const [, ...options] = Array.isArray(setting) ? (setting as unknown[]) : [];
  return options.flatMap((option) => {
    const { globals, paths, patterns, object, property } = option as {
      globals?: { name: string }[];
      paths?: { name: string }[];
      patterns?: { group: string[] }[];
      object?: string;
      property?: string;
    };
    if (object ?? property) return [[object, property].filter(Boolean).join(".")];
    return [
      ...(globals ?? []).map(({ name }) => name),
      ...(paths ?? []).map(({ name }) => name),
      ...(patterns ?? []).flatMap(({ group }) => group),
    ];
  });
}

const covers = ({ files, excludeFiles = [] }: Block, path: string) =>
  files.some((glob) => matchesGlob(path, glob)) &&
  !excludeFiles.some((glob) => matchesGlob(path, glob));

/** Oxlint takes a rule's options from the last block that sets it, so a second list replaces the first. */
export function replacedLists(config: LintConfig, paths: readonly string[]) {
  const rules = ["no-restricted-globals", "no-restricted-imports", "no-restricted-properties"];
  const problems = new Map<string, string>();
  for (const rule of rules) {
    const blocks = config.overrides.filter((block) => block.rules?.[rule] !== undefined);
    for (const path of paths) {
      const lists = blocks
        .filter((block) => covers(block, path))
        .map((block) => ({ block, names: restrictedNames(block.rules![rule]) }));
      const last = lists.at(-1);
      if (!last) continue;
      const lost = lists.flatMap(({ names }) => names).filter((name) => !last.names.includes(name));
      if (lost.length === 0) continue;
      const names = [...new Set(lost)].join(", ");
      const key = `${rule} ${names} ${last.block.files.join()}`;
      if (problems.has(key)) continue;
      problems.set(
        key,
        `${rule} no longer refuses ${names} in ${path}: the block for ${last.block.files.join(", ")} replaces the earlier list. Repeat those names in that block, or exclude its files from the earlier one.`,
      );
    }
  }
  return [...problems.values()];
}

export function rulesNotOn(config: LintConfig, ownRules: readonly string[]) {
  const on = new Set(
    [config.rules, ...config.overrides.map(({ rules }) => rules)].flatMap((rules) =>
      Object.entries(rules ?? {})
        .filter(([, setting]) => (Array.isArray(setting) ? setting[0] : setting) !== "off")
        .map(([rule]) => rule),
    ),
  );
  return ownRules
    .filter((rule) => !on.has(rule))
    .map((rule) => `${rule} is written but .oxlintrc.json never turns it on.`);
}

async function readOwnRules(config: LintConfig) {
  const plugins = [config, ...config.overrides]
    .flatMap(({ jsPlugins = [] }) => jsPlugins)
    .filter((plugin) => plugin.startsWith("./"));
  const rules = await Promise.all(
    plugins.map(async (path) => {
      const { default: plugin } = (await import(pathToFileURL(path).href)) as {
        default: { meta: { name: string }; rules: object };
      };
      return Object.keys(plugin.rules).map((rule) => `${plugin.meta.name}/${rule}`);
    }),
  );
  return rules.flat();
}

if (import.meta.main) {
  const config = JSON.parse(readFileSync(".oxlintrc.json", "utf8")) as LintConfig;
  const paths = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  const problems = [
    ...missingFolders(config, paths),
    ...replacedLists(config, paths),
    ...rulesNotOn(config, await readOwnRules(config)),
  ];
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { shapesOf } from "./code-shape.ts";
import { copiesToRemove, copiesWithAReason } from "./copied-code-list.ts";
import { mostlyTheSame, longFunctions } from "./named-functions.ts";
import { lineAt, parsed, type Node, type ParsedFile } from "./syntax.ts";

export const minimumRun = 12;

export const messages = {
  same: "Write it once and import it, so a fix can't miss the other copy. A rule about the product's data goes in apps/<product>/contracts, what the screens share in apps/<product>/client or i18n, web parts the site also shows in apps/<product>/web's exports, and what both products need in packages/<name>. Only code that must stay apart goes in copiesWithAReason in tooling/checks/copied-code-list.ts, with its reason.",
  almost:
    "These two functions share a name and most of their code. Keep one and pass what differs.",
  grown: (allowed: number) =>
    `The list allows ${allowed}. Give the new part one home instead of writing it twice.`,
  grownWithAReason: (lines: number, reason: string) =>
    `The list allows fewer: "${reason}" If that covers the new part, write \`lines: ${lines}\` in tooling/checks/copied-code-list.ts. If not, give the new part one home.`,
  shrunk: (lines: number) =>
    `Write \`lines: ${lines}\` for the pair in tooling/checks/copied-code-list.ts, so nobody can copy the rest back.`,
  gone: "Remove the pair from tooling/checks/copied-code-list.ts, so nobody can copy it back.",
};

interface Line {
  text: string;
  number: number;
}

interface Source extends ParsedFile {
  lines: Line[];
}

interface Place {
  path: string;
  start: number;
  end: number;
}

interface Copy {
  one: Place;
  other: Place;
  advice: string;
}

interface SharedCode {
  files: readonly [string, string];
  /** How many lines of the first file are also in the second. */
  lines: number;
  largest: Copy;
}

const isImport = (statement: Node) =>
  statement.type === "ImportDeclaration" ||
  statement.type === "ExportAllDeclaration" ||
  (statement.type === "ExportNamedDeclaration" && statement.declaration === null);

function codeLines(file: ParsedFile): Line[] {
  const imported = new Set(
    file.program.body.filter(isImport).flatMap(({ start, end }) => {
      const first = lineAt(file, start);
      return Array.from({ length: lineAt(file, end) - first + 1 }, (_, index) => first + index);
    }),
  );
  return file.source
    .split("\n")
    .map((raw, index) => ({ text: raw.trim(), number: index + 1 }))
    .filter(({ text, number }) => text !== "" && !imported.has(number));
}

const pairKey = (files: readonly [string, string]) => files.toSorted().join(" ");
const carriesMeaning = (line: Line) => /\w{3,}/.test(line.text);
const apart = (one: Place, other: Place) =>
  one.path !== other.path || one.end < other.start || other.end < one.start;

function copiesIn(places: readonly Place[], advice: string): Copy[] {
  return places.flatMap((one, index) =>
    places
      .slice(index + 1)
      .filter((other) => apart(one, other))
      .map((other) => ({ one, other, advice })),
  );
}

function runs({ path, lines }: Source) {
  return lines.flatMap((line, index) => {
    const run = lines.slice(index, index + minimumRun);
    const last = run[minimumRun - 1];
    if (!last || run.filter(carriesMeaning).length < minimumRun / 2) return [];
    const text = run.map((each) => each.text).join("\n");
    return [{ text, place: { path, start: line.number, end: last.number } }];
  });
}

function shapes(source: Source) {
  return shapesOf(source).map(({ text, start, end }) => ({
    text,
    place: { path: source.path, start: lineAt(source, start), end: lineAt(source, end) },
  }));
}

function sameCode(sources: readonly Source[]): Copy[] {
  return [runs, shapes].flatMap((piecesOf) => {
    const places = Map.groupBy(sources.flatMap(piecesOf), ({ text }) => text);
    return [...places.values()].flatMap((same) =>
      copiesIn(
        same.map(({ place }) => place),
        messages.same,
      ),
    );
  });
}

const isPhone = (path: string) => /\/mobile\//.test(path);
const drawsApart = (name: string, one: string, other: string) =>
  /^[A-Z]/.test(name) && isPhone(one) !== isPhone(other);

function almostCopied(sources: readonly Source[]): Copy[] {
  const functions = sources
    .filter(({ path }) => !path.includes("/pages/"))
    .flatMap((source) =>
      longFunctions(source).map((each) => ({
        ...each,
        place: {
          path: source.path,
          start: lineAt(source, each.start),
          end: lineAt(source, each.end),
        },
      })),
    );
  return [...Map.groupBy(functions, ({ name }) => name).values()].flatMap((named) =>
    named.flatMap((one, index) =>
      named
        .slice(index + 1)
        .filter(
          (other) =>
            one.place.path !== other.place.path &&
            !drawsApart(one.name, one.place.path, other.place.path) &&
            mostlyTheSame(one, other),
        )
        .map((other) => ({ one: one.place, other: other.place, advice: messages.almost })),
    ),
  );
}

export function sharedCode(files: ReadonlyMap<string, string>): SharedCode[] {
  const sources = [...files]
    .map(([path, source]) => parsed(path, source))
    .map((file) => ({ ...file, lines: codeLines(file) }))
    .sort((a, b) => (a.path < b.path ? -1 : 1));
  const linesOf = new Map(sources.map(({ path, lines }) => [path, lines]));
  const pairs = Map.groupBy([...sameCode(sources), ...almostCopied(sources)], ({ one, other }) =>
    pairKey([one.path, other.path]),
  );
  return [...pairs.values()]
    .map((copies) => {
      const size = ({ one }: Copy) => one.end - one.start;
      const largest = copies.reduce((best, copy) => (size(copy) > size(best) ? copy : best));
      const { one, other } = largest;
      const shared = linesOf
        .get(one.path)!
        .filter(({ number }) =>
          copies.some((copy) => copy.one.start <= number && number <= copy.one.end),
        );
      return { files: [one.path, other.path] as const, lines: shared.length, largest };
    })
    .sort((a, b) => b.lines - a.lines);
}

interface ListedPair {
  files: readonly [string, string];
  lines: number;
  reason?: string;
}

function adviceOn({ lines, largest }: SharedCode, listed: ListedPair | undefined) {
  if (!listed) return largest.advice;
  if (lines < listed.lines) return messages.shrunk(lines);
  return listed.reason
    ? messages.grownWithAReason(lines, listed.reason)
    : messages.grown(listed.lines);
}

export function copiedCodeProblems(
  files: ReadonlyMap<string, string>,
  listed: readonly ListedPair[] = [...copiesWithAReason, ...copiesToRemove],
): string[] {
  const found = sharedCode(files);
  const allowed = new Map(listed.map((pair) => [pairKey(pair.files), pair]));
  const pairs = new Set(found.map((pair) => pairKey(pair.files)));
  return [
    ...found
      .filter((pair) => allowed.get(pairKey(pair.files))?.lines !== pair.lines)
      .map((pair) => {
        const { one, other } = pair.largest;
        const advice = adviceOn(pair, allowed.get(pairKey(pair.files)));
        return `${one.path}:${one.start} and ${other.path}:${other.start} share ${pair.lines} lines. ${advice}`;
      }),
    ...listed
      .filter((pair) => !pairs.has(pairKey(pair.files)))
      .map(
        ({ files: [one, other] }) => `${one} and ${other} no longer share code. ${messages.gone}`,
      ),
  ];
}

const checked = /^(?:apps\/[^/.][^/]*\/[^/]+|packages\/[^/.][^/]*)\/src\/.+\.tsx?$/;
const unchecked =
  /\.spec\.|testing|\.gen\.ts$|\.d\.ts$|\/ui\/shadcn\/|\/locales\/|^packages\/mobile-testing\//;

export function productSources(root: string) {
  const paths = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps", "packages"],
    { cwd: root, encoding: "utf8" },
  )
    .split("\n")
    .filter((path) => checked.test(path) && !unchecked.test(path) && existsSync(join(root, path)));
  return new Map(paths.map((path) => [path, readFileSync(join(root, path), "utf8")]));
}

if (import.meta.main) {
  const problems = copiedCodeProblems(
    productSources(fileURLToPath(new URL("../../", import.meta.url))),
  );
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}

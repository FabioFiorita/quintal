import { matchesGlob, posix } from "node:path";
import { linesOf, type Pattern, type PlaceInCode } from "@porcelain/contracts";
import { spaced } from "@quintal/api/contracts/rules";
import { DaemonError } from "../../errors.ts";
import { readText } from "../../git/files.ts";
import type { Workspace } from "../../git/workspace.ts";
import type { CheckedKind, QuotedPiece } from "./prompts.ts";

export function matching(
  code: readonly string[],
  { like, except }: Pick<CheckedKind, "like" | "except">,
) {
  const isIn = (path: string, patterns: readonly string[]) =>
    patterns.some((one) => matchesGlob(path, posix.normalize(one)));
  return code.filter((path) => isIn(path, like) && !isIn(path, except));
}

function readerOf(workspace: Workspace, code: readonly string[]) {
  const known = new Set(code);
  const read = new Map<string, Promise<readonly string[]>>();
  async function linesIn(path: string) {
    try {
      return linesOf((await readText(workspace, path)).content);
    } catch (error) {
      if (error instanceof DaemonError) return [];
      throw error;
    }
  }
  return {
    has: (path: string) => known.has(path),
    lines(path: string) {
      const lines = read.get(path) ?? linesIn(path);
      read.set(path, lines);
      return lines;
    },
  };
}

type Reader = ReturnType<typeof readerOf>;

async function quoted(reader: Reader, piece: QuotedPiece): Promise<PlaceInCode | undefined> {
  const path = posix.normalize(piece.path);
  const said = spaced(piece.opening);
  const { first, key } = piece;
  if (!reader.has(path) || said === "" || key.last < key.first) return undefined;
  const lines = await reader.lines(path);
  const [found] = lines
    .flatMap((line, index) => (spaced(line) === said ? [index + 1] : []))
    .sort((a, b) => Math.abs(a - first) - Math.abs(b - first));
  if (found === undefined) return undefined;
  const startLine = Math.max(1, key.first + found - first);
  const endLine = Math.min(lines.length, key.last + found - first);
  return endLine < startLine ? undefined : { path, startLine, endLine };
}

async function sortedFiles(reader: Reader, code: readonly string[], kind: CheckedKind) {
  const all = new Set(matching(code, kind));
  const placed = new Map<string, { way: number; line: number }>();
  for (const [way, { files }] of kind.ways.entries()) {
    for (const { path, line } of files) {
      const file = posix.normalize(path);
      if (!reader.has(file)) continue;
      all.add(file);
      if (!placed.has(file)) placed.set(file, { way, line: Math.max(1, line) });
    }
  }
  for (const [way, { sign }] of kind.ways.entries()) {
    if (!sign) continue;
    for (const path of all) {
      const line = (await reader.lines(path)).findIndex((text) => text.includes(sign)) + 1;
      if (line > 0 && !placed.has(path)) placed.set(path, { way, line });
    }
  }
  return {
    unsorted: [...all].filter((path) => !placed.has(path)),
    filesOf: (wanted: number) =>
      [...placed]
        .filter(([, { way }]) => way === wanted)
        .map(([path, { line }]) => ({ path, line }))
        .sort((a, b) => a.path.localeCompare(b.path)),
  };
}

const short = (text: string, most: number) => spaced(text).slice(0, most);

async function confirmed(
  reader: Reader,
  code: readonly string[],
  kind: CheckedKind,
): Promise<Pattern | undefined> {
  const { unsorted, filesOf } = await sortedFiles(reader, code, kind);
  const found = await Promise.all(
    kind.ways.map(async ({ name, how, reason, piece }, index) => {
      const files = filesOf(index);
      const example = (await quoted(reader, piece)) ?? {
        path: files[0]?.path ?? "",
        startLine: files[0]?.line ?? 1,
        endLine: files[0]?.line ?? 1,
      };
      return {
        number: index + 1,
        way: {
          name: short(name, 200),
          how: short(how, 400),
          reason: short(reason ?? "", 400) || null,
          example,
          files,
        },
      };
    }),
  );
  const ways = found
    .filter(({ way }) => way.files.length > 0 && way.name !== "")
    .sort((a, b) => b.way.files.length - a.way.files.length);
  const placeOf = (number: number | null) => ways.findIndex((one) => one.number === number);
  const proof = await Promise.all(
    kind.proof.map(async ({ way, piece }) => {
      const lines = await quoted(reader, piece);
      return lines && placeOf(way) >= 0 ? { way: placeOf(way), ...lines } : undefined;
    }),
  );
  const shown = proof.filter((one) => one !== undefined).sort((a, b) => a.way - b.way);
  const isProved = new Set(shown.map(({ way }) => way)).size === Math.min(2, ways.length);
  const total = ways.reduce((sum, { way }) => sum + way.files.length, unsorted.length);
  const [name, finding] = [short(kind.name, 200), short(kind.finding, 400)];
  if (!isProved || shown.length > 2 || total < 2 || name === "" || finding === "") return undefined;
  const keep = placeOf(kind.keep);
  return {
    name,
    finding,
    worth: kind.worth,
    keep: keep < 0 ? null : keep,
    proof: shown,
    ways: ways.map(({ way }) => way),
    unsorted,
  };
}

export async function confirmPatterns(
  workspace: Workspace,
  code: readonly string[],
  kinds: readonly CheckedKind[],
) {
  const reader = readerOf(workspace, code);
  const patterns = [];
  for (const kind of kinds) patterns.push(await confirmed(reader, code, kind));
  return patterns.filter((pattern) => pattern !== undefined);
}

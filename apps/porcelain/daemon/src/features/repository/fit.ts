import { posix } from "node:path";
import type { FileChange, NewGroup } from "@porcelain/contracts";
import { supportKind } from "../../git/supporting.ts";

const isTest = (path: string) => supportKind(path) === "tests";

type Section = NonNullable<NewGroup["sections"]>[number];
type Parts = Pick<Section, "core" | "repeats">;

interface Listed extends Parts {
  readonly sections: readonly Section[];
  readonly supporting: string[];
}

export const namedFiles = ({ core, repeats }: Parts) => [...core, ...repeats];

const hasFiles = (part: Parts) => namedFiles(part).length > 0;

function whole({ core, repeats, sections, supporting }: Listed) {
  const named = sections.filter(hasFiles);
  return {
    core: [...core, ...named.flatMap((section) => section.core)],
    repeats: [...repeats, ...named.flatMap((section) => section.repeats)],
    sections: named,
    supporting,
  };
}

function codeFirst({ core, repeats, sections, supporting }: Listed) {
  const code = (paths: readonly string[]) => paths.filter((path) => !isTest(path));
  const named = sections
    .map((section) => ({ ...section, core: code(section.core), repeats: code(section.repeats) }))
    .filter(hasFiles);
  const every = [{ core, repeats }, ...sections].flatMap(namedFiles);
  const own = code([...core, ...repeats]);
  const first = code(core);
  if (first.length === 0 && named.length === 0) first.push(...own.slice(0, 1));
  const isFirst = new Set(first);
  return {
    core: [...first, ...named.flatMap((section) => section.core)],
    repeats: [
      ...own.filter((path) => !isFirst.has(path)),
      ...named.flatMap((section) => section.repeats),
    ],
    sections: named,
    supporting: [...supporting, ...every.filter(isTest)],
  };
}

export function fitToFiles(
  files: readonly Pick<FileChange, "path" | "oldPath">[],
  groups: readonly NewGroup[],
) {
  const named = new Map([
    ...files.flatMap(({ path, oldPath }) => (oldPath ? [[oldPath, path] as const] : [])),
    ...files.map(({ path }) => [path, path] as const),
  ]);
  const waiting = new Set(files.map(({ path }) => path));
  const ignored = new Set<string>();
  const take = (paths: readonly string[]) =>
    paths.flatMap((given) => {
      const path = named.get(posix.normalize(given));
      if (path === undefined) ignored.add(given);
      return path !== undefined && waiting.delete(path) ? [path] : [];
    });
  const takeEach = (part: "core" | "repeats") =>
    groups.map((group) => ({
      sections: group.sections.map((section) => take(section[part])),
      own: take(group[part]),
    }));
  const cores = takeEach("core");
  const supports = groups.map(({ supporting }) => take(supporting));
  const repeats = takeEach("repeats");
  const fitted = groups
    .map(({ title, summary, evidence, quick, sections }, index) => {
      const listed = {
        core: cores[index]!.own,
        repeats: repeats[index]!.own,
        sections: sections.map((section, at) => ({
          ...section,
          core: cores[index]!.sections[at]!,
          repeats: repeats[index]!.sections[at]!,
        })),
        supporting: supports[index]!,
      };
      return { title, summary, evidence, quick, ...(quick ? whole(listed) : codeFirst(listed)) };
    })
    .filter((group) => hasFiles(group) || group.supporting.length > 0);
  return { groups: fitted, other: [...waiting], ignored: [...ignored] };
}

export type Fitted = ReturnType<typeof fitToFiles>;

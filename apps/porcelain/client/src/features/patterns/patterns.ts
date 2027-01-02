import {
  folderOf,
  nameOf,
  type Pattern,
  type PatternsOfProject,
  type PlaceInCode,
  type Reading,
  type ThreadStarter,
  type Way,
} from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import { agentNames, countWords, silentWords } from "../../words.ts";
import { useFindPatterns } from "./reading.ts";

export interface Language {
  readonly t: Translate;
  readonly locale: Locale;
}

export function usePatternFinder(
  { t, locale }: Language,
  project: string,
  found: PatternsOfProject,
) {
  const { mutate, isPending, variables, error } = useFindPatterns(project);
  return {
    find: (area?: string) => mutate({ area, language: locale }),
    stateOf: (area?: string) => {
      const isLast = variables !== undefined && variables.area === area;
      const asked = area ?? null;
      const failed = found.problems.find((one) => one.area === asked);
      const working = (isLast && isPending) || found.working.includes(asked);
      const lastError = isLast && !working ? error : null;
      return {
        working,
        error: lastError,
        problem:
          failed && !working
            ? (silentWords(t, failed.silentFolder) ??
              t(failed.problem === "checker_timed_out" ? "patterns.slow" : "patterns.failed"))
            : undefined,
        isQuiet: !working && !lastError && !failed,
      };
    },
  };
}

export type FinderState = ReturnType<ReturnType<typeof usePatternFinder>["stateOf"]>;

export interface FindingShown {
  readonly state: FinderState;
  readonly words: string;
  readonly onRetry: () => void;
}

export function foldersBySize({ folders }: PatternsOfProject) {
  const largest = Math.max(1, ...folders.map(({ files }) => files));
  return folders.map(({ path, files }) => {
    const named = path.replace(/\/src$/, "");
    return {
      path,
      name: nameOf(named),
      inside: named.includes("/") ? folderOf(named) : undefined,
      files,
      largest,
    };
  });
}

export const areaName = ({ places }: PatternsOfProject, area: string) =>
  places?.parts.find(({ folder }) => folder === area)?.name ?? area;

export const sizeOf = ({ ways, unsorted }: Pattern) =>
  ways.reduce((sum, { files }) => sum + files.length, unsorted.length);

const isAlike = ({ ways, unsorted }: Pattern) => ways.length === 1 && unsorted.length === 0;

export function patternGroups(t: Translate, { patterns }: Reading) {
  const listed = patterns.map((pattern, index) => ({ pattern, index }));
  const groups = [
    {
      title: t("patterns.worth"),
      patterns: listed.filter(({ pattern }) => pattern.worth && !isAlike(pattern)),
      alike: false,
    },
    {
      title: t("patterns.know"),
      patterns: listed.filter(({ pattern }) => !pattern.worth && !isAlike(pattern)),
      alike: false,
    },
    {
      title: t("patterns.alike"),
      patterns: listed.filter(({ pattern }) => isAlike(pattern)),
      alike: true,
    },
  ];
  return groups.filter((group) => group.patterns.length > 0);
}

export function differencesIn({ t, locale }: Language, pattern: Pattern) {
  const { format } = countWords({ t, locale });
  const [usual, ...others] = pattern.ways;
  const same = usual?.files.length ?? 0;
  const different = others.reduce((sum, { files }) => sum + files.length, 0);
  if (same * 2 <= sizeOf(pattern) || different === 0) return undefined;
  const numbers = { same: format(same), number: format(different), ways: format(others.length) };
  if (different === 1) return t("patterns.differ.one", numbers);
  if (others.length === 1) return t("patterns.differ.same", numbers);
  if (others.length === different) return t("patterns.differ.each", numbers);
  return t("patterns.differ.ways", numbers);
}

const mostShown = 4;

export function waysInShort({ t, locale }: Language, { ways, unsorted }: Pattern) {
  const shown = ways.length <= mostShown ? ways : ways.slice(0, mostShown - 1);
  const rest = ways.slice(shown.length);
  return [
    ...shown.map(({ name, files }) => ({ name, files: files.length })),
    ...(rest.length > 0
      ? [
          {
            name: t("patterns.moreWays", { number: countWords({ t, locale }).format(rest.length) }),
            files: rest.reduce((sum, { files }) => sum + files.length, 0),
          },
        ]
      : []),
    ...(unsorted.length > 0 ? [{ name: t("patterns.unsorted"), files: unsorted.length }] : []),
  ];
}

const mostAlone = 3;

export function foldedWays({ ways }: Pattern) {
  const alone = ways.flatMap(({ files }, way) => (way > 0 && files.length === 1 ? [way] : []));
  return alone.length > mostAlone ? alone : [];
}

const aboutIn = ({ proof }: Pattern) => ({
  usual: proof[0]?.way ?? 0,
  other: proof.at(-1)?.way ?? 0,
});

export const firstWay = (pattern: Pattern) => aboutIn(pattern).other;

export function placeIn({ ways, proof }: Pattern, way: number, path: string): PlaceInCode {
  const shown = [...proof.filter((one) => one.way === way), ways[way]?.example];
  const line = ways[way]?.files.find((file) => file.path === path)?.line ?? 1;
  const place = shown.find((one) => one?.path === path) ?? { startLine: line, endLine: line };
  return { path, startLine: place.startLine, endLine: place.endLine };
}

export function comparisonOf(t: Translate, pattern: Pattern, chosen: number | undefined) {
  const { usual, other } = aboutIn(pattern);
  const at = chosen !== undefined && pattern.ways[chosen] ? chosen : other;
  const sideOf = (way: number) => {
    const { name, how, reason, files, example } = pattern.ways[way] as Way;
    const shown = pattern.proof.find((one) => one.way === way) ?? example;
    return { way, name, how, reason, files, path: shown.path };
  };
  const [beside, side] = [at === usual ? undefined : sideOf(usual), sideOf(at)];
  return {
    at,
    beside,
    side,
    title:
      beside && at !== other
        ? t("patterns.beside", { way: side.name, other: beside.name })
        : pattern.finding,
  };
}

export type ComparedWay = ReturnType<typeof comparisonOf>["side"];

export const canFollow = ({ keep, ways }: Pattern, way: number) =>
  keep !== null && way !== keep && ways[way]?.reason === null;

export type Goal = "look" | "match";

const linesAt = ({ path, startLine, endLine }: PlaceInCode) =>
  startLine === endLine ? `${path}:${startLine}` : `${path}:${startLine}-${endLine}`;

const mostListed = 12;

export function threadFor(
  { t, locale }: Language,
  { headSha }: Reading,
  pattern: Pattern,
  goal: Goal,
  compared: Pick<ReturnType<typeof comparisonOf>, "side" | "beside">,
) {
  const { format } = countWords({ t, locale });
  const { side, beside } = compared;
  const { usual, other } = aboutIn(pattern);
  const keep = pattern.keep === null ? undefined : pattern.ways[pattern.keep];
  const total = format(sizeOf(pattern));
  const filesOf = ({ way, name, how, files, path }: ComparedWay) => {
    const paths = new Set([path, ...files.map((file) => file.path)]);
    const places = [...paths].map((one) => `- ${linesAt(placeIn(pattern, way, one))}`);
    return [
      t("patterns.ask.way", { way: name, number: format(files.length), total, how }),
      ...places.slice(0, mostListed),
      ...(places.length > mostListed
        ? [t("patterns.ask.more", { number: format(places.length - mostListed) })]
        : []),
    ].join("\n");
  };
  const question =
    side.way === usual || side.way === other
      ? pattern.finding
      : t("patterns.ask.why", {
          pattern: pattern.name,
          number: format(side.files.length),
          total,
        });
  const isMatch = goal === "match" && keep !== undefined;
  const isKeptShown = pattern.keep === side.way || pattern.keep === beside?.way;
  return {
    title: `${pattern.name}: ${t(`patterns.goal.${goal}`)}`,
    changesCode: isMatch,
    text: [
      isMatch
        ? t("patterns.ask.match", { way: keep.name, how: keep.how })
        : t("patterns.ask.look", { question }),
      filesOf(side),
      ...(beside ? [filesOf(beside)] : []),
      ...(isMatch && !isKeptShown
        ? [t("patterns.ask.follow", { place: linesAt(keep.example) })]
        : []),
      t("patterns.ask.check", { sha: headSha.slice(0, 9) }),
      t(isMatch ? "patterns.ask.match.end" : "patterns.ask.look.end"),
    ].join("\n\n"),
  };
}

export const starterWords = (t: Translate, { agent, model, folder }: NonNullable<ThreadStarter>) =>
  folder === null
    ? t("patterns.thread.usual", { agent: agentNames[agent], model })
    : t("patterns.thread.folder", { agent: agentNames[agent], model, folder });

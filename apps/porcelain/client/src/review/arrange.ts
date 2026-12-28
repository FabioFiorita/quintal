import {
  folderOf,
  losesTests,
  type ChangedFile,
  type Changes,
  supportKinds,
} from "@porcelain/contracts";
import { matcher } from "@porcelain/contracts/rules";

export const orders = ["related", "folders"] as const;
export const shownFiles = ["all", "left"] as const;
export const supportingChoices = ["hidden", "shown"] as const;

const few = 3;

export interface FilePart {
  readonly key: string;
  readonly kind: "first" | "rest" | "similar" | "tests" | "supporting" | "reviewed";
  readonly files: readonly ChangedFile[];
  readonly folds: boolean;
  readonly open: boolean;
  readonly drawn: readonly ChangedFile[];
}

export interface FileGroup {
  readonly key: string;
  readonly title: string;
  readonly summary: string;
  readonly files: readonly ChangedFile[];
  readonly inReview: readonly ChangedFile[];
  readonly hidden: number;
  readonly done: boolean;
  readonly parts: readonly FilePart[];
}

export interface Sorted extends Pick<FileGroup, "key" | "title" | "summary"> {
  readonly core: readonly ChangedFile[];
  readonly repeats: readonly ChangedFile[];
  readonly evidence: readonly string[];
}

export type Order = (typeof orders)[number];

export function sortedBy({ files, related }: Changes, order: Order): Sorted[] {
  if (order === "folders" || !related) {
    return [...Map.groupBy(files, ({ path }) => folderOf(path))].map(([folder, core]) => ({
      key: folder,
      title: folder,
      summary: "",
      core,
      repeats: [],
      evidence: [],
    }));
  }
  const fileAt = new Map(files.map((file) => [file.path, file]));
  const at = (paths: readonly string[]) => paths.flatMap((path) => fileAt.get(path) ?? []);
  return [
    ...related.groups.map(({ core, repeats, ...group }, index) => ({
      ...group,
      key: `${index} ${group.title}`,
      core: at(core),
      repeats: at(repeats),
    })),
    {
      key: "other",
      title: "",
      summary: "",
      core: [],
      repeats: at(related.other),
      evidence: [],
    },
  ];
}

export function reviewSet(
  files: readonly ChangedFile[],
  choice: (typeof supportingChoices)[number],
) {
  const supporting = files.filter((file) => file.supporting);
  const canHide = supporting.length > 0 && supporting.length < files.length;
  const hides = canHide && choice === "hidden";
  const inReview = hides ? files.filter((file) => !file.supporting) : files;
  const byKind = Map.groupBy(supporting, ({ supportKind }) => supportKind);
  return {
    supporting: canHide ? supporting.length : 0,
    supportKinds: [...supportKinds, null].flatMap((kind) => {
      const number = byKind.get(kind)?.length ?? 0;
      return canHide && number > 0 ? [{ kind, number }] : [];
    }),
    hides,
    inReview,
    left: inReview.filter(({ reviewed }) => !reviewed).length,
  };
}

const waits = ({ reviewed }: ChangedFile) => !reviewed;

const inReviewOf = ({ core, repeats }: Sorted, hides: boolean) =>
  [...core, ...repeats].filter(({ supporting }) => !hides || !supporting);

export function groupProgress(sorted: readonly Sorted[], hides: boolean) {
  const sizes = sorted.map((group) => inReviewOf(group, hides)).filter((files) => files.length > 0);
  return { total: sizes.length, done: sizes.filter((files) => !files.some(waits)).length };
}

export function arrange(
  sorted: readonly Sorted[],
  {
    hides,
    shown,
    find,
    open,
    openGroup,
    unfolded,
  }: {
    hides: boolean;
    shown: (typeof shownFiles)[number];
    find: string;
    open: string | undefined;
    openGroup: string | undefined;
    unfolded: ReadonlySet<string>;
  },
): FileGroup[] {
  const matches = matcher(find);
  const isWanted = ({ reviewed, supporting }: ChangedFile) =>
    (shown === "all" || !reviewed) && (find !== "" || !hides || !supporting);
  const stays = (file: ChangedFile) => matches(file.path) && (file.path === open || isWanted(file));
  return sorted.flatMap((group) => {
    const { key, title, summary, core, repeats } = group;
    const every = [...core, ...repeats];
    const inReview = inReviewOf(group, hides);
    const files = every.filter(stays);
    if (files.length === 0 && (key !== openGroup || inReview.length === 0)) return [];
    const done = inReview.length > 0 && !inReview.some(waits);
    const part = (kind: FilePart["kind"], inside: readonly ChangedFile[], folds: boolean) => {
      const foldKey = `${key} ${kind}`;
      const isOpen = !folds || find !== "" || unfolded.has(foldKey);
      const drawn = isOpen ? inside : inside.filter(({ path }) => path === open);
      return { key: foldKey, kind, files: inside, folds, open: isOpen, drawn };
    };
    const isPlain = (file: ChangedFile) => stays(file) && !file.supporting && !losesTests(file);
    const [first, others] = [core.filter(isPlain), repeats.filter(isPlain)];
    const lost = files.filter(losesTests);
    const folds = others.length > few;
    const parts = done
      ? [part("reviewed", files, true)]
      : [
          folds && first.length > 0
            ? part("first", first, false)
            : part("rest", folds ? first : [...first, ...others], false),
          part("similar", folds ? others : [], true),
          part("tests", lost, lost.length > few),
          part(
            "supporting",
            files.filter(({ supporting }) => supporting),
            false,
          ),
        ];
    return {
      key,
      title,
      summary,
      files,
      inReview,
      hidden: hides ? every.length - inReview.length : 0,
      done,
      parts: parts.filter((one) => one.files.length > 0),
    };
  });
}

export const drawn = (groups: readonly FileGroup[]) =>
  groups.flatMap(({ parts }) => parts.flatMap((part) => part.drawn));

export function nextToReview(
  files: readonly ChangedFile[],
  path: string,
  marked: readonly ChangedFile[] = [],
) {
  const skipped = new Set(marked.map((file) => file.path));
  const at = files.findIndex((file) => file.path === path);
  return [...files.slice(at + 1), ...files.slice(0, Math.max(0, at))].find(
    (file) => waits(file) && !skipped.has(file.path),
  );
}

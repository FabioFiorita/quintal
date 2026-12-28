import { folderOf, type ChangedFile, type Changes } from "@porcelain/contracts";
import { matcher } from "@porcelain/contracts/rules";

export const orders = ["claims", "folders", "related"] as const;
export const shownFiles = ["all", "left"] as const;
export const supportingChoices = ["hidden", "shown"] as const;

const few = 3;

export interface FileGroup {
  readonly key: string;
  readonly title: string;
  readonly summary: string;
  readonly claimId: string | null;
  readonly files: readonly ChangedFile[];
  readonly first: readonly ChangedFile[];
  readonly foldKey: string;
  readonly folded: readonly ChangedFile[];
  readonly unfolded: readonly ChangedFile[];
  readonly supporting: readonly ChangedFile[];
}

interface Sorted extends Pick<FileGroup, "key" | "title" | "claimId"> {
  readonly summary?: string;
  readonly core: readonly ChangedFile[];
  readonly repeats?: readonly ChangedFile[];
}

type Order = (typeof orders)[number];

function groupsOf({ files, groups, related }: Changes, order: Order): Sorted[] {
  const fileAt = new Map(files.map((file) => [file.path, file]));
  const at = (paths: readonly string[]) => paths.flatMap((path) => fileAt.get(path) ?? []);
  switch (order) {
    case "folders":
      return [...Map.groupBy(files, ({ path }) => folderOf(path))].map(([folder, inside]) => ({
        key: folder,
        title: folder,
        claimId: null,
        core: inside,
      }));
    case "claims":
      return groups.map(({ title, claimId, paths }) => ({
        key: claimId ?? title,
        title,
        claimId,
        core: at(paths),
      }));
    case "related":
      if (!related) return [];
      return [
        ...related.groups.map(({ title, summary, core, repeats }, index) => ({
          key: `${index} ${title}`,
          title,
          summary,
          claimId: null,
          core: at(core),
          repeats: at(repeats),
        })),
        { key: "other", title: "", claimId: null, core: [], repeats: at(related.other) },
      ];
  }
}

export function reviewSet(
  files: readonly ChangedFile[],
  choice: (typeof supportingChoices)[number],
) {
  const supporting = files.filter((file) => file.supporting).length;
  const canHide = supporting > 0 && supporting < files.length;
  const hides = canHide && choice === "hidden";
  const inReview = hides ? files.filter((file) => !file.supporting) : files;
  return {
    supporting: canHide ? supporting : 0,
    hides,
    inReview,
    left: inReview.filter(({ reviewed }) => !reviewed).length,
  };
}

export function arrange(
  changes: Changes,
  {
    order,
    hides,
    shown,
    find,
    open,
    unfolded,
  }: {
    order: Order;
    hides: boolean;
    shown: (typeof shownFiles)[number];
    find: string;
    open: string | undefined;
    unfolded: ReadonlySet<string>;
  },
): FileGroup[] {
  const matches = matcher(find);
  const isWanted = ({ reviewed, supporting }: ChangedFile) =>
    (shown === "all" || !reviewed) && (find !== "" || !hides || !supporting);
  const stays = (file: ChangedFile) => matches(file.path) && (file.path === open || isWanted(file));
  return groupsOf(changes, order).flatMap(({ core, repeats = [], summary = "", ...group }) => {
    const files = [...core, ...repeats].filter(stays);
    if (files.length === 0) return [];
    const done = order === "related" && files.every(({ reviewed }) => reviewed);
    const isApart = ({ supporting }: ChangedFile) => order === "related" && !done && supporting;
    const isListed = (file: ChangedFile) => stays(file) && !isApart(file);
    const [first, others] = [core.filter(isListed), repeats.filter(isListed)];
    const folds = others.length > few;
    const folded = done ? files : folds ? others : [];
    const foldKey = `${group.key} ${done}`;
    const showsAll = find !== "" || unfolded.has(foldKey);
    return {
      ...group,
      summary,
      files,
      first: done ? [] : folds ? first : [...first, ...others],
      foldKey,
      folded,
      unfolded: showsAll ? folded : folded.filter(({ path }) => path === open),
      supporting: files.filter(isApart),
    };
  });
}

export const drawn = (groups: readonly FileGroup[]) =>
  groups.flatMap(({ first, unfolded, supporting }) => [...first, ...unfolded, ...supporting]);

export function nextToReview(files: readonly ChangedFile[], path: string) {
  const at = files.findIndex((file) => file.path === path);
  return [...files.slice(at + 1), ...files.slice(0, Math.max(0, at))].find(
    ({ reviewed }) => !reviewed,
  );
}

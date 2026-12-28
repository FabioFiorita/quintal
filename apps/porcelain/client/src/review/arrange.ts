import { folderOf, type ChangedFile, type Changes } from "@porcelain/contracts";
import { matcher } from "@porcelain/contracts/rules";

export const orders = ["claims", "folders", "related"] as const;
export const shownFiles = ["all", "left"] as const;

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

export function arrange(
  changes: Changes,
  {
    order,
    shown,
    find,
    open,
    unfolded,
  }: {
    order: Order;
    shown: (typeof shownFiles)[number];
    find: string;
    open: string | undefined;
    unfolded: ReadonlySet<string>;
  },
): FileGroup[] {
  const matches = matcher(find);
  const stays = ({ path, reviewed }: ChangedFile) =>
    matches(path) && (shown === "all" || !reviewed || path === open);
  return groupsOf(changes, order).flatMap(({ core, repeats = [], summary = "", ...group }) => {
    const [first, others] = [core.filter(stays), repeats.filter(stays)];
    const files = [...first, ...others];
    if (files.length === 0) return [];
    const done = order === "related" && files.every(({ reviewed }) => reviewed);
    const folds = others.length > few;
    const folded = done ? files : folds ? others : [];
    const foldKey = `${group.key} ${done}`;
    const showsAll = find !== "" || unfolded.has(foldKey);
    return {
      ...group,
      summary,
      files,
      first: done ? [] : folds ? first : files,
      foldKey,
      folded,
      unfolded: showsAll ? folded : folded.filter(({ path }) => path === open),
    };
  });
}

export const drawn = (groups: readonly FileGroup[]) =>
  groups.flatMap(({ first, unfolded }) => [...first, ...unfolded]);

export function nextToReview(files: readonly ChangedFile[], path: string) {
  const at = files.findIndex((file) => file.path === path);
  return [...files.slice(at + 1), ...files.slice(0, Math.max(0, at))].find(
    ({ reviewed }) => !reviewed,
  );
}

import type { ChangedFile, Changes } from "@porcelain/contracts";
import { matcher } from "@/ui/matcher.pure.ts";

export const orders = ["claims", "folders"] as const;
export const shownFiles = ["all", "left"] as const;

export interface FileGroup {
  readonly key: string;
  readonly title: string;
  readonly claimId: string | null;
  readonly files: readonly ChangedFile[];
}

export const folderOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/"))) || "/";

function groupsOf({ files, groups }: Changes, order: (typeof orders)[number]): FileGroup[] {
  if (order === "folders") {
    return [...Map.groupBy(files, ({ path }) => folderOf(path))].map(([folder, inside]) => ({
      key: folder,
      title: folder,
      claimId: null,
      files: inside,
    }));
  }
  const fileAt = new Map(files.map((file) => [file.path, file]));
  return groups.map(({ title, claimId, paths }) => ({
    key: claimId ?? title,
    title,
    claimId,
    files: paths.flatMap((path) => fileAt.get(path) ?? []),
  }));
}

export function arrange(
  changes: Changes,
  {
    order,
    shown,
    find,
    open,
  }: {
    order: (typeof orders)[number];
    shown: (typeof shownFiles)[number];
    find: string;
    open: string | undefined;
  },
): FileGroup[] {
  const matches = matcher(find);
  const stays = ({ path, reviewed }: ChangedFile) =>
    matches(path) && (shown === "all" || !reviewed || path === open);
  return groupsOf(changes, order)
    .map((group) => ({ ...group, files: group.files.filter(stays) }))
    .filter(({ files }) => files.length > 0);
}

export function nextToReview(files: readonly ChangedFile[], path: string) {
  const at = files.findIndex((file) => file.path === path);
  return [...files.slice(at + 1), ...files.slice(0, Math.max(0, at))].find(
    ({ reviewed }) => !reviewed,
  );
}

import { useChanges, useTree } from "@porcelain/client";
import type { ChangedFile } from "@porcelain/contracts";
import { Input } from "@quintal/ui/shadcn/input";
import { useState } from "react";
import { nameOf } from "@/features/claims/status-words.ts";
import { Loaded } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { FileRow, FileTree, type FileChange } from "@/ui/file-tree.tsx";

const mostFound = 200;

const changeOf = ({ status }: ChangedFile): FileChange =>
  status === "deleted"
    ? "deleted"
    : status === "added" || status === "untracked"
      ? "added"
      : "modified";

export function FilesPane() {
  const { t } = useLanguage();
  const { topicId, place, show } = usePlace();
  const [search, setSearch] = useState("");
  const { data: changed } = useChanges(topicId, "topic");
  const changes = new Map(changed?.files.map((file) => [file.path, changeOf(file)]));
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const open = (path: string) => show({ path });
  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 border-b px-4 py-2 wide:px-5">
        <Input
          type="search"
          aria-label={t("files.search")}
          placeholder={t("files.search")}
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          className="h-8 bg-raised text-sm"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 wide:p-3">
        <Loaded query={useTree(topicId)}>
          {(paths) => {
            if (words.length === 0) {
              return (
                <FileTree
                  label={t("view.files")}
                  paths={paths}
                  changes={changes}
                  selected={place.path}
                  onSelect={open}
                />
              );
            }
            const found = paths.filter((path) =>
              words.every((word) => path.toLowerCase().includes(word)),
            );
            if (found.length === 0) {
              return <p className="px-3 py-2 text-muted-foreground">{t("files.notFound")}</p>;
            }
            return found
              .slice(0, mostFound)
              .map((path) => (
                <FileRow
                  key={path}
                  path={path}
                  name={nameOf(path)}
                  folder={path.slice(0, Math.max(0, path.lastIndexOf("/")))}
                  change={changes.get(path)}
                  selected={path === place.path}
                  onSelect={open}
                />
              ));
          }}
        </Loaded>
      </div>
    </div>
  );
}

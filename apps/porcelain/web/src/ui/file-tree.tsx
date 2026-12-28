import { cn } from "cn";
import { useState } from "react";
import { foldersOf, isInside, treeOf, type TreeNode } from "./file-tree.pure.ts";
import { ChevronRightIcon, FileIcon, FolderIcon, FolderOpenIcon } from "./icons.ts";

export type FileChange = "added" | "modified" | "deleted";

const letters: Record<FileChange, string> = { added: "A", modified: "M", deleted: "D" };
const letterColors: Record<FileChange, string> = {
  added: "text-added",
  modified: "text-amber-ink",
  deleted: "text-removed",
};

export function FileTree({
  label,
  paths,
  changes,
  selected,
  onSelect,
}: {
  label: string;
  paths: readonly string[];
  changes: ReadonlyMap<string, FileChange>;
  selected: string | undefined;
  onSelect: (path: string) => void;
}) {
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(new Map());
  const changedFolders = foldersOf(changes.keys());
  const hasChange = (folder: string) => changedFolders.has(folder);
  const isOpen = (folder: string) =>
    toggled.get(folder) ??
    ((selected !== undefined && isInside(folder, selected)) || hasChange(folder));

  const branch = (nodes: readonly TreeNode[], depth: number) => (
    <ul className={cn(depth > 0 && "ml-[15px] border-l border-border pl-1.5")}>
      {nodes.map((node) => (
        <li key={node.path}>
          {node.kind === "folder" ? (
            <>
              <button
                type="button"
                aria-expanded={isOpen(node.path)}
                onClick={() => setToggled(new Map(toggled).set(node.path, !isOpen(node.path)))}
                className="group flex h-7 w-full items-center gap-1.5 rounded-md px-1.5 text-left text-sm transition-colors hover:bg-hover"
              >
                <ChevronRightIcon
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-muted-foreground transition-transform group-aria-expanded:rotate-90"
                />
                {isOpen(node.path) ? (
                  <FolderOpenIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                ) : (
                  <FolderIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                )}
                <span className="truncate">{node.name}</span>
                {!isOpen(node.path) && hasChange(node.path) ? (
                  <span className="ml-auto size-1.5 shrink-0 rounded-full bg-amber" />
                ) : null}
              </button>
              {isOpen(node.path) ? branch(node.children, depth + 1) : null}
            </>
          ) : (
            <FileRow
              path={node.path}
              name={node.name}
              change={changes.get(node.path)}
              selected={selected === node.path}
              onSelect={onSelect}
            />
          )}
        </li>
      ))}
    </ul>
  );

  return <nav aria-label={label}>{branch(treeOf(paths), 0)}</nav>;
}

export function FileRow({
  path,
  name,
  folder,
  change,
  selected,
  onSelect,
}: {
  path: string;
  name: string;
  folder?: string;
  change?: FileChange | undefined;
  selected: boolean;
  onSelect: (path: string) => void;
}) {
  return (
    <button
      type="button"
      aria-current={selected ? "true" : undefined}
      onClick={() => onSelect(path)}
      className={cn(
        "flex h-7 w-full items-center gap-1.5 rounded-md pr-2 pl-6 text-left text-sm transition-colors",
        selected ? "bg-pick font-medium" : "hover:bg-hover",
      )}
    >
      <FileIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <span className="truncate">{name}</span>
      {folder ? (
        <span className="flex-1 truncate text-xs text-muted-foreground">{folder}</span>
      ) : null}
      {change ? (
        <span className={cn("ml-auto shrink-0 font-mono text-xs", letterColors[change])}>
          {letters[change]}
        </span>
      ) : null}
    </button>
  );
}

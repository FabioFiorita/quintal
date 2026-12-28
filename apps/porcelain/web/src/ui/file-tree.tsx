import { cn } from "cn";
import { useState, type ReactNode } from "react";
import { foldersOf, isInside, type TreeNode } from "./file-tree.pure.ts";
import { ChevronRightIcon, FileIcon, FolderIcon, FolderOpenIcon } from "./icons.ts";
import { PathName } from "./path-name.tsx";

export type FileChange = "added" | "modified" | "deleted";

const letters: Record<FileChange, string> = { added: "A", modified: "M", deleted: "D" };
const letterColors: Record<FileChange, string> = {
  added: "text-added",
  modified: "text-amber-ink",
  deleted: "text-removed",
};

const mostOpened = 40;

export function FileTree({
  label,
  nodes,
  changes,
  selected,
  reveal,
  options,
  onSelect,
}: {
  label: string;
  nodes: readonly TreeNode[];
  changes: ReadonlyMap<string, FileChange>;
  selected: string | undefined;
  reveal: string | undefined;
  options: (path: string) => ReactNode;
  onSelect: (path: string) => void;
}) {
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(new Map());
  const changedFolders = foldersOf(changes.keys());
  const opensChanges = changes.size <= mostOpened;
  const hasChange = (folder: string) => changedFolders.has(folder);
  const isOpen = (folder: string) =>
    toggled.get(folder) ??
    ((reveal !== undefined && isInside(folder, reveal)) || (opensChanges && hasChange(folder)));

  const branch = (inside: readonly TreeNode[], depth: number) => (
    <ul className={cn(depth > 0 && "ml-[15px] border-l border-border pl-1.5")}>
      {inside.map((node) => (
        <li key={node.path}>
          {node.kind === "folder" ? (
            <>
              <TreeRow options={options(node.path)}>
                <button
                  type="button"
                  aria-expanded={isOpen(node.path)}
                  onClick={() => setToggled(new Map(toggled).set(node.path, !isOpen(node.path)))}
                  className="group flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md pl-1.5 text-left text-sm"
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
                  <PathName path={node.name} />
                  {!isOpen(node.path) && hasChange(node.path) ? (
                    <span className="mr-1 ml-auto size-1.5 shrink-0 rounded-full bg-amber" />
                  ) : null}
                </button>
              </TreeRow>
              {isOpen(node.path) ? branch(node.children, depth + 1) : null}
            </>
          ) : (
            <TreeRow selected={selected === node.path} options={options(node.path)}>
              <FileRow
                path={node.path}
                name={node.name}
                change={changes.get(node.path)}
                selected={selected === node.path}
                onSelect={onSelect}
              />
            </TreeRow>
          )}
        </li>
      ))}
    </ul>
  );

  return <nav aria-label={label}>{branch(nodes, 0)}</nav>;
}

export function TreeRow({
  selected,
  options,
  children,
}: {
  selected?: boolean;
  options?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "group/row flex h-7 items-center rounded-md pr-0.5 transition-colors",
        selected ? "bg-pick" : "hover:bg-hover has-data-popup-open:bg-hover",
      )}
    >
      {children}
      {options}
    </div>
  );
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
        "flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md pr-1 pl-6 text-left text-sm",
        selected && "font-medium",
      )}
    >
      <FileIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <PathName path={name} />
      {folder ? (
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{folder}</span>
      ) : null}
      {change ? (
        <span className={cn("ml-auto shrink-0 font-mono text-xs", letterColors[change])}>
          {letters[change]}
        </span>
      ) : null}
    </button>
  );
}

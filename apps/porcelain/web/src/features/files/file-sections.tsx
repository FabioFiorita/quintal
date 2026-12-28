import type { FileRoot, Files } from "@porcelain/client";
import type { ChangedFile } from "@porcelain/contracts";
import { useState, type ReactNode } from "react";
import { useCounts } from "@/features/counts.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { rootOf, treeOf, type TreeNode } from "@/ui/file-tree.pure.ts";
import { FileTree, type FileChange } from "@/ui/file-tree.tsx";
import { ChevronRightIcon } from "@/ui/icons.ts";
import { FileOptions } from "./file-options.tsx";

export const changeOf = ({ status }: ChangedFile): FileChange =>
  status === "deleted"
    ? "deleted"
    : status === "added" || status === "untracked"
      ? "added"
      : "modified";

const roots = (given: readonly FileRoot[]) => given.map(({ path, files }) => rootOf(path, files));
const countIn = (given: readonly FileRoot[]) =>
  given.reduce((sum, { files }) => sum + files.length, 0);

export function FileSections({
  files,
  onSelect,
}: {
  files: Files;
  onSelect: (path: string) => void;
}) {
  const { t } = useLanguage();
  const { place } = usePlace();
  const { shown, changed } = files;
  if (!shown) return null;
  const { pinned, touched, other, hidden } = shown;
  const { path } = place;
  const changes = new Map([...changed].map(([name, file]) => [name, changeOf(file)]));
  const isTouched = path !== undefined && touched.includes(path);
  const isOther = path !== undefined && other.includes(path);
  const calm = pinned.length > 0 || touched.length > 0;
  const tree = (label: string, nodes: readonly TreeNode[], reveals: boolean) => (
    <FileTree
      label={label}
      nodes={nodes}
      changes={reveals ? changes : none}
      selected={path}
      reveal={reveals || !isTouched ? path : undefined}
      options={(at) => <FileOptions files={files} path={at} />}
      onSelect={onSelect}
    />
  );
  return (
    <div className="flex flex-col gap-4">
      {pinned.length > 0 ? (
        <section>
          <Heading>{t("files.pinned")}</Heading>
          {tree(t("files.pinned"), roots(pinned), false)}
        </section>
      ) : null}
      {touched.length > 0 ? (
        <section>
          <Heading>{t("files.touched")}</Heading>
          {tree(t("files.touched"), treeOf(touched), true)}
        </section>
      ) : null}
      <div className={calm ? "border-t pt-2" : undefined}>
        {other.length > 0 ? (
          <Fold
            title={t(calm ? "files.other" : "files.all")}
            number={other.length}
            starts={!calm || isOther}
          >
            {tree(t("files.all"), treeOf(other), false)}
          </Fold>
        ) : null}
        {hidden.length > 0 ? (
          <Fold title={t("files.hidden")} number={countIn(hidden)} starts={false}>
            <p className="px-2 pb-1 text-xs text-muted-foreground">{t("files.hidden.body")}</p>
            {tree(t("files.hidden"), roots(hidden), false)}
          </Fold>
        ) : null}
      </div>
    </div>
  );
}

const none: ReadonlyMap<string, FileChange> = new Map();

const Heading = ({ children }: { children: string }) => (
  <h2 className="px-2 pb-1 font-sans text-xs font-medium text-muted-foreground">{children}</h2>
);

function Fold({
  title,
  number,
  starts,
  children,
}: {
  title: string;
  number: number;
  starts: boolean;
  children: ReactNode;
}) {
  const { format } = useCounts();
  const [chosen, choose] = useState<boolean>();
  const open = chosen ?? starts;
  return (
    <section>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => choose(!open)}
        className="group flex h-8 w-full items-center gap-1.5 rounded-md px-1.5 text-left text-sm font-medium transition-colors hover:bg-hover"
      >
        <ChevronRightIcon
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground transition-transform group-aria-expanded:rotate-90"
        />
        {title}
        <span className="ml-auto pr-1.5 text-xs font-normal text-muted-foreground tabular-nums">
          {format(number)}
        </span>
      </button>
      {open ? children : null}
    </section>
  );
}

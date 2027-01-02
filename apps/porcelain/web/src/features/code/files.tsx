import {
  type FileRow,
  fileRows,
  filesFound,
  reviewedRows,
  isNotThere,
  useProjectFile,
  useProjectTree,
  useTokens,
  useUnfolded,
} from "@porcelain/client";
import { folderOf, nameOf, type ProjectTree } from "@porcelain/contracts";
import { type CSSProperties, useState } from "react";
import { Loaded } from "@/features/loaded.tsx";
import { PathLine } from "@/features/proof/banner.tsx";
import { useWide } from "@/features/topic/panes.ts";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { CodeView } from "@/ui/code/code-view.tsx";
import { SearchField } from "@/ui/fields.tsx";
import { ChevronLeftIcon, ChevronRightIcon, FileIcon, FolderIcon } from "@/ui/icons.ts";
import { Quiet } from "@/ui/notice.tsx";
import { Row } from "@/ui/row.tsx";
import { Split } from "@/ui/split.tsx";
import { useCodePlace } from "./place.ts";

const quiet = "size-4 shrink-0 text-muted-foreground";
const rowClass = "h-7.5 items-center gap-2 rounded-md py-0 max-wide:h-10";

export function Files() {
  const { t } = useLanguage();
  const { projectId, path } = useCodePlace();
  const query = useProjectTree(projectId);
  const wide = useWide();
  if (query.data === undefined && isNotThere(query.error))
    return <Quiet title={t("files.update")} />;
  const list = <Loaded query={query}>{(tree) => <FileList tree={tree} />}</Loaded>;
  const file = path ? <OpenFile key={path} path={path} /> : null;
  if (wide) {
    return (
      <Split
        label={t("files.resize")}
        left={<main className="h-full">{list}</main>}
        right={
          <aside aria-label={t("proof.title")} className="h-full overflow-hidden">
            {file ?? <Quiet title={t("files.pick")} />}
          </aside>
        }
      />
    );
  }
  return (
    <main className="relative h-full">
      <div inert={file !== null} className="h-full">
        {list}
      </div>
      {file ? <div className="absolute inset-0 bg-background">{file}</div> : null}
    </main>
  );
}

function FileList({ tree }: { tree: ProjectTree }) {
  const { t } = useLanguage();
  const [find, setFind] = useState("");
  const found = filesFound(tree.paths, find);
  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 border-b px-4 py-2.5">
        <SearchField
          label={t("files.search")}
          value={find}
          onChange={(event) => setFind(event.currentTarget.value)}
        />
      </div>
      <div key={find} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {find.trim() === "" ? (
          <Tree tree={tree} />
        ) : found.length === 0 ? (
          <Quiet title={t("files.notFound")} />
        ) : (
          <ul>
            {found.map((path) => (
              <FoundRow key={path} path={path} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Tree({ tree }: { tree: ProjectTree }) {
  const { t } = useLanguage();
  const { projectId } = useCodePlace();
  const { unfolded, fold } = useUnfolded();
  const reviewed = reviewedRows(projectId, tree, unfolded);
  const everything = `everything ${projectId}`;
  const isOpen = reviewed.length === 0 || unfolded.has(everything);
  return (
    <>
      {reviewed.length > 0 ? (
        <>
          <section aria-label={t("files.reviewed")} className="mb-2 border-b pb-2">
            <h2 className="p-2 pt-1 font-sans text-xs font-medium text-muted-foreground">
              {t("files.reviewed")}
            </h2>
            <ul>
              {reviewed.map((row) => (
                <TreeRow
                  key={row.path}
                  row={row}
                  inFolder={row.depth === 0 ? folderOf(row.path) : undefined}
                />
              ))}
            </ul>
          </section>
          <Row
            selected={false}
            aria-expanded={isOpen}
            onClick={() => fold(everything)}
            className={`group px-2 ${rowClass}`}
          >
            <FoldMark />
            <span className="font-medium">{t("files.all")}</span>
          </Row>
        </>
      ) : null}
      {isOpen ? (
        <ul>
          {fileRows(projectId, tree.paths, unfolded).map((row) => (
            <TreeRow key={row.path} row={row} />
          ))}
        </ul>
      ) : null}
    </>
  );
}

const FoldMark = () => (
  <ChevronRightIcon
    aria-hidden="true"
    className="size-3.5 shrink-0 text-muted-foreground transition-transform group-aria-expanded:rotate-90"
  />
);

function TreeRow({
  row: { path, name, depth, folder },
  inFolder,
}: {
  row: FileRow;
  inFolder?: string | undefined;
}) {
  const { path: open, openFile } = useCodePlace();
  const { fold } = useUnfolded();
  const Icon = folder ? FolderIcon : FileIcon;
  return (
    <li className="[contain-intrinsic-size:auto_30px] [content-visibility:auto]">
      <Row
        selected={path === open}
        title={path}
        aria-expanded={folder?.isOpen}
        onClick={() => (folder ? fold(folder.key) : openFile(path))}
        style={{ "--indent": `${8 + depth * 16}px` } as CSSProperties}
        className={`group pl-[min(var(--indent),45%)] ${rowClass}`}
      >
        {folder ? <FoldMark /> : <span className="size-3.5 shrink-0" />}
        <Icon aria-hidden="true" className={quiet} />
        <span className="truncate">{name}</span>
        {inFolder ? (
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{inFolder}</span>
        ) : null}
      </Row>
    </li>
  );
}

function FoundRow({ path }: { path: string }) {
  const { path: open, openFile } = useCodePlace();
  return (
    <li>
      <Row
        selected={path === open}
        title={path}
        onClick={() => openFile(path)}
        className={`px-2 ${rowClass}`}
      >
        <FileIcon aria-hidden="true" className={quiet} />
        <span className="truncate">{nameOf(path)}</span>
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          {folderOf(path)}
        </span>
      </Row>
    </li>
  );
}

function OpenFile({ path }: { path: string }) {
  const { t } = useLanguage();
  const { projectId, closeFile } = useCodePlace();
  const wide = useWide();
  return (
    <div className="flex h-full flex-col">
      {wide ? null : (
        <div className="flex min-h-11 shrink-0 items-center gap-2 border-b bg-raised px-3 py-1.5">
          <IconButton label={t("app.back")} onClick={closeFile} className="-ml-1">
            <ChevronLeftIcon />
          </IconButton>
          <p className="truncate font-semibold">{nameOf(path)}</p>
        </div>
      )}
      <PathLine path={path} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <Loaded query={useProjectFile(projectId, path)}>
          {({ content }) => <Code path={path} code={content} />}
        </Loaded>
      </div>
    </div>
  );
}

const Code = ({ path, code }: { path: string; code: string }) => (
  <CodeView code={code} tokens={useTokens(path, code)} />
);

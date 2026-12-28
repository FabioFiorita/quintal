import type { Asker, Files } from "@porcelain/client";
import { folderOf, lineRange, nameOf, type FileMatch } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { Failure, Waiting } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { FileRow, TreeRow } from "@/ui/file-tree.tsx";
import { EnterIcon, RefreshCwIcon, TextSearchIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { changeOf } from "./file-sections.tsx";

export type FoundRow =
  | { readonly kind: "match"; readonly match: FileMatch }
  | { readonly kind: "file"; readonly path: string }
  | { readonly kind: "ask" };

const activeRow = "bg-hover inset-ring inset-ring-edge";
const nearest = (row: HTMLElement | null) => row?.scrollIntoView({ block: "nearest" });

export function Found({
  asker,
  rows,
  active,
  files,
  onOpen,
}: {
  asker: Asker;
  rows: readonly FoundRow[];
  active: number;
  files: Files;
  onOpen: (row: FoundRow) => void;
}) {
  const { t } = useLanguage();
  const { place } = usePlace();
  const { found, question } = asker;
  const isAsked = asker.working || asker.failed || found !== undefined;
  const hasFiles = rows.some(({ kind }) => kind === "file");
  const each = (kind: FoundRow["kind"], draw: (row: FoundRow, isActive: boolean) => ReactNode) =>
    rows.map((row, index) =>
      row.kind === kind ? (
        <div
          key={index}
          ref={index === active ? nearest : undefined}
          className={`scroll-my-14 ${kind === "ask" ? "sticky bottom-0" : ""}`}
        >
          {draw(row, index === active)}
        </div>
      ) : null,
    );
  return (
    <div className="flex flex-col gap-4">
      {isAsked ? (
        <section aria-label={t("files.found")}>
          <Answer asker={asker} />
          {each("match", (row, isActive) =>
            row.kind === "match" ? (
              <Match
                match={row.match}
                active={isActive}
                selected={place.path === row.match.path && place.from === row.match.startLine}
                onOpen={() => onOpen(row)}
              />
            ) : null,
          )}
        </section>
      ) : null}
      {hasFiles ? (
        <section aria-label={t("files.named")}>
          {isAsked ? (
            <h2 className="px-2 pb-1 font-sans text-xs font-medium text-muted-foreground">
              {t("files.named")}
            </h2>
          ) : null}
          {each("file", (row, isActive) =>
            row.kind === "file" ? (
              <div className={`rounded-md ${isActive ? activeRow : ""}`}>
                <TreeRow selected={row.path === place.path && !place.from}>
                  <FileRow
                    path={row.path}
                    name={nameOf(row.path)}
                    folder={folderOf(row.path)}
                    change={changeAt(files, row.path)}
                    selected={row.path === place.path && !place.from}
                    onSelect={() => onOpen(row)}
                  />
                </TreeRow>
              </div>
            ) : null,
          )}
        </section>
      ) : isAsked ? null : (
        <p className="px-2 text-muted-foreground">{t("files.notFound")}</p>
      )}
      {each("ask", (row, isActive) => (
        <button
          type="button"
          aria-keyshortcuts={isActive ? "Enter" : undefined}
          onClick={() => onOpen(row)}
          className={`flex w-full items-center gap-2.5 rounded-lg border bg-raised px-3 py-2.5 text-left shadow-key transition-colors hover:border-celadon ${isActive ? "border-celadon" : ""}`}
        >
          <TextSearchIcon aria-hidden="true" className="size-4 shrink-0 text-celadon-ink" />
          <span className="min-w-0 flex-1 truncate font-medium">
            {t("files.ask", { question })}
          </span>
          {isActive ? (
            <EnterIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          ) : null}
        </button>
      ))}
    </div>
  );
}

function changeAt({ changed }: Files, path: string) {
  const file = changed.get(path);
  return file && changeOf(file);
}

function Answer({ asker }: { asker: Asker }) {
  const { t } = useLanguage();
  const { working, failed, error, found, finder, ask } = asker;
  if (working) {
    return (
      <div className="flex flex-col gap-3 px-2">
        <p role="status" className="text-pretty text-muted-foreground">
          {t("files.ask.working")}
        </p>
        <Waiting />
      </div>
    );
  }
  if (failed || !found) {
    return (
      <Notice
        action={
          <Button compact onClick={ask}>
            {t("app.retry")}
          </Button>
        }
      >
        {error ? <Failure error={error} /> : t("files.ask.failed")}
      </Notice>
    );
  }
  return (
    <div className="flex items-end justify-between gap-3 pb-1.5 pl-2">
      <div role="status">
        <h2 className="text-base font-semibold">
          {t(found.matches.length > 0 ? "files.found" : "files.ask.none")}
        </h2>
        {found.matches.length > 0 ? (
          <p className="text-xs text-muted-foreground">{t("files.found.by", { name: finder })}</p>
        ) : null}
      </div>
      <Button compact variant="ghost" onClick={ask}>
        <RefreshCwIcon aria-hidden="true" />
        {t("files.ask.again")}
      </Button>
    </div>
  );
}

function Match({
  match: { path, startLine, endLine, reason },
  active,
  selected,
  onOpen,
}: {
  match: FileMatch;
  active: boolean;
  selected: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={selected ? "true" : undefined}
      onClick={onOpen}
      className={`flex w-full flex-col gap-0.5 rounded-lg px-2 py-2 text-left transition-colors ${selected ? "bg-pick" : active ? activeRow : "hover:bg-hover"}`}
    >
      <span className="flex w-full items-baseline gap-2">
        <span className="max-w-full shrink-0 truncate font-mono text-xs font-medium">
          {nameOf(path)}
          <span className="font-normal text-celadon-ink">:{lineRange({ startLine, endLine })}</span>
        </span>
        <span className="truncate text-xs text-muted-foreground">{folderOf(path)}</span>
      </span>
      <span className="text-pretty">{reason}</span>
    </button>
  );
}

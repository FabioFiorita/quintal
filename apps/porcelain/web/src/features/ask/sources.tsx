import { folderOf, lineRange, nameOf, type ShownQuestion } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { useDates } from "@/features/counts.ts";
import { useLanguage } from "@/language.tsx";
import { CommitIcon, FileIcon } from "@/ui/icons.ts";
import { Row } from "@/ui/row.tsx";

export interface Source {
  readonly path?: string | undefined;
  readonly from?: number | undefined;
  readonly to?: number | undefined;
  readonly at?: string | undefined;
  readonly commit?: string | undefined;
}

export type Opened = Source & { readonly ask?: "open" | "behind" | undefined };

export function Sources({
  question: { places, commits, headSha },
  opened,
  onOpen,
}: {
  question: ShownQuestion;
  opened: Opened;
  onOpen: (source: Source) => void;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  if (places.length + commits.length === 0) {
    return <p className="text-muted-foreground">{t("ask.unbacked")}</p>;
  }
  return (
    <ul aria-label={t("ask.sources")} className="flex flex-col rounded-xl border bg-raised p-1">
      {places.map(({ path, startLine, endLine, note, foundIn }) => (
        <SourceRow
          key={`${path} ${startLine}`}
          icon={<FileIcon aria-hidden="true" />}
          name={
            foundIn === null ? nameOf(path) : `${nameOf(path)}:${lineRange({ startLine, endLine })}`
          }
          detail={<span className="min-w-0 truncate">{folderOf(path)}</span>}
          note={foundIn === null ? t("ask.gone") : note}
          title={path}
          selected={!opened.commit && opened.path === path && opened.from === startLine}
          disabled={foundIn === null}
          onClick={() =>
            onOpen({
              path,
              from: startLine,
              to: endLine,
              at: foundIn === "answered" ? headSha : undefined,
            })
          }
        />
      ))}
      {commits.map(({ sha, subject, authoredAt, note }) => (
        <SourceRow
          key={sha}
          icon={<CommitIcon aria-hidden="true" />}
          name={subject}
          detail={<span className="shrink-0">{dates.day(authoredAt)}</span>}
          note={note}
          title={sha}
          selected={opened.commit === sha}
          onClick={() => onOpen({ commit: sha })}
        />
      ))}
    </ul>
  );
}

function SourceRow({
  icon,
  name,
  detail,
  note,
  ...row
}: {
  icon: ReactNode;
  name: string;
  detail: ReactNode;
  note: string;
  title: string;
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <Row {...row} className="items-start gap-2.5 px-2.5 py-2 disabled:pointer-events-none">
        <span className="mt-0.5 shrink-0 text-muted-foreground *:size-4">{icon}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-baseline gap-2 *:not-first:text-xs *:not-first:text-muted-foreground">
            <span className="min-w-0 truncate font-medium">{name}</span>
            {detail}
          </span>
          <span className="text-pretty text-muted-foreground">{note}</span>
        </span>
      </Row>
    </li>
  );
}

import { isQuestion, useAsker, useFiles, useOrganizer } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { matcher } from "@porcelain/contracts/rules";
import { useState, type KeyboardEvent } from "react";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { SearchField } from "@/ui/fields.tsx";
import { FolderTreeIcon, TextSearchIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { Row } from "@/ui/row.tsx";
import { FileSections } from "./file-sections.tsx";
import { Found, type FoundRow } from "./found.tsx";
import { Suggestion } from "./suggestion.tsx";

const mostFound = 200;

export function FilesPane({ detail: { topic } }: { detail: TopicDetail }) {
  const { t, locale } = useLanguage();
  const { topicId, place, pick, show } = usePlace();
  const [search, setSearch] = useState(place.find ?? "");
  const [moved, setMoved] = useState<number>();
  const files = useFiles(topic);
  const organizer = useOrganizer(topic.projectId, locale);
  const asker = useAsker(topicId, search);
  const searching = asker.question !== "";
  const named = searching
    ? (files.tree.data ?? []).filter(matcher(search)).slice(0, mostFound)
    : [];
  const find = search || undefined;

  const look = (next: string) => {
    setSearch(next);
    setMoved(undefined);
    pick({ ...place, find: next || undefined });
  };
  const rows: readonly FoundRow[] = [
    ...(asker.found?.matches ?? []).map((match) => ({ kind: "match" as const, match })),
    ...named.map((path) => ({ kind: "file" as const, path })),
    ...(asker.canAsk ? [{ kind: "ask" as const }] : []),
  ];
  const first = asker.canAsk && isQuestion(search) ? rows.length - 1 : 0;
  const active = Math.min(moved ?? first, rows.length - 1);
  const open = (row: FoundRow | undefined) => {
    if (row?.kind === "ask") asker.ask();
    if (row?.kind === "file") show({ find, path: row.path });
    if (row?.kind === "match") {
      const { path, startLine, endLine } = row.match;
      show({ find, path, from: startLine, to: endLine });
    }
  };
  const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!searching || event.nativeEvent.isComposing) return;
    const step = steps[event.key];
    if (step) setMoved(Math.max(0, Math.min(rows.length - 1, active + step)));
    else if (event.key === "Enter") open(rows[active]);
    else return;
    event.preventDefault();
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-4 py-3 wide:px-5">
        <SearchField
          label={t("files.searchOrAsk")}
          value={search}
          onChange={(event) => look(event.currentTarget.value)}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1"
        />
        <Button
          loading={organizer.working}
          onClick={() => {
            look("");
            organizer.organize();
          }}
        >
          <FolderTreeIcon aria-hidden="true" className="text-muted-foreground" />
          <span className="max-wide:sr-only">{t("files.organize")}</span>
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-2 pt-3 wide:px-3">
        {files.problem ? (
          <Notice>
            <Failure error={files.problem} />
          </Notice>
        ) : null}
        <Loaded query={files.tree}>
          {() =>
            searching ? (
              <Found asker={asker} rows={rows} active={active} files={files} onOpen={open} />
            ) : (
              <>
                <Suggestion organizer={organizer} />
                {asker.earlier ? (
                  <Row
                    selected={false}
                    onClick={() => look(asker.earlier?.question ?? "")}
                    className="items-center gap-2 border bg-raised py-2"
                  >
                    <TextSearchIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-celadon-ink"
                    />
                    <span className="shrink-0 text-muted-foreground">{t("files.ask.earlier")}</span>
                    <span className="truncate font-medium">{asker.earlier.question}</span>
                  </Row>
                ) : null}
                <FileSections files={files} onSelect={(path) => show({ path })} />
              </>
            )
          }
        </Loaded>
      </div>
    </div>
  );
}

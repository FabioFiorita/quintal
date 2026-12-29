import { distinctTitles } from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@quintal/ui/shadcn/collapsible";
import { useAt } from "@quintal/ui/hooks/use-render-again-at";
import { useParams } from "@tanstack/react-router";
import { useState } from "react";
import { useCounts } from "@/features/counts.ts";
import { useLanguage } from "@/language.tsx";
import { useKept } from "@/ui/hooks/use-kept.ts";
import { ArchiveIcon, ChevronRightIcon } from "@/ui/icons.ts";
import { TopicRow } from "./topic-row.tsx";

const undoFor = 8000;

export function useJustArchived() {
  const [last, setLast] = useState<{ topicId: string; until: number }>();
  useAt(last?.until ?? null, () => setLast(undefined));
  const archived = (topicId: string) => setLast({ topicId, until: Date.now() + undoFor });
  return [last?.topicId, archived] as const;
}

export function ArchivedTopics({
  projectId,
  topics,
  onOpen,
}: {
  projectId: string;
  topics: readonly ListedTopic[];
  onOpen: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { topicId } = useParams({ strict: false });
  const [kept, keep] = useKept(`porcelain.archive.${projectId}`, ["closed", "open"]);
  const isOpen = kept === "open";
  const titles = distinctTitles(topics);
  const rows = (shown: readonly ListedTopic[]) => (
    <ul className="flex flex-col gap-px pt-px">
      {shown.map((topic) => (
        <li key={topic.id}>
          <TopicRow
            topic={topic}
            title={titles.get(topic.id) ?? { shared: "", own: topic.title }}
            onOpen={onOpen}
          />
        </li>
      ))}
    </ul>
  );
  return (
    <Collapsible
      open={isOpen}
      onOpenChange={(next) => keep(next ? "open" : "closed")}
      className="pt-px pl-3.5"
    >
      <CollapsibleTrigger className="group flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-muted-foreground transition-colors hover:bg-hover hover:text-foreground max-wide:h-11">
        <ArchiveIcon aria-hidden="true" className="size-4 shrink-0" />
        <span className="flex-1 truncate">{t("archive.title")}</span>
        <span className="text-xs tabular-nums">{format(topics.length)}</span>
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform group-aria-expanded:rotate-90"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>{rows(topics)}</CollapsibleContent>
      {isOpen ? null : rows(topics.filter(({ id }) => id === topicId))}
    </Collapsible>
  );
}

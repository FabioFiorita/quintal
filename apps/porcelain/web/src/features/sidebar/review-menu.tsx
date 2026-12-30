import { isArchived, labelsIn, toggled, useTopics } from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "@/language.tsx";
import {
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/ui/context-menu.tsx";
import { ArchiveIcon, ArchiveRestoreIcon, PlusIcon, TagIcon, TrashIcon } from "@/ui/icons.ts";
import { DeleteDialog } from "./delete-dialog.tsx";
import { LabelDialog } from "./label-dialog.tsx";

export function ReviewMenu({
  topic,
  onArchive,
  onLabel,
}: {
  topic: ListedTopic;
  onArchive: () => void;
  onLabel: (labels: readonly string[]) => void;
}) {
  const { t } = useLanguage();
  const [naming, setNaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { labels } = topic;
  const known = labelsIn(useTopics().data ?? []);
  const archived = isArchived(topic);
  const Icon = archived ? ArchiveRestoreIcon : ArchiveIcon;
  return (
    <>
      <ContextMenuContent>
        {known.length > 0 ? (
          <ContextMenuSub>
            <ContextMenuSubTrigger className="gap-2.5">
              <TagIcon aria-hidden="true" />
              {t("labels.title")}
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              {known.map((label) => (
                <ContextMenuCheckboxItem
                  key={label}
                  checked={labels.includes(label)}
                  onCheckedChange={() => onLabel(toggled(labels, label))}
                >
                  <span className="max-w-56 truncate">{label}</span>
                </ContextMenuCheckboxItem>
              ))}
              <ContextMenuSeparator />
              <ContextMenuItem onClick={() => setNaming(true)}>
                <PlusIcon aria-hidden="true" />
                {t("labels.new")}
              </ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        ) : (
          <ContextMenuItem onClick={() => setNaming(true)}>
            <TagIcon aria-hidden="true" />
            {t("labels.new")}
          </ContextMenuItem>
        )}
        <ContextMenuItem onClick={onArchive}>
          <Icon aria-hidden="true" />
          {t(archived ? "archive.bringBack" : "archive.archive")}
        </ContextMenuItem>
        {archived ? (
          <ContextMenuItem variant="destructive" onClick={() => setDeleting(true)}>
            <TrashIcon aria-hidden="true" />
            {t("delete.open")}
          </ContextMenuItem>
        ) : null}
      </ContextMenuContent>
      <LabelDialog
        open={naming}
        onOpen={setNaming}
        onAdd={(label) => onLabel([...labels, label])}
      />
      <DeleteDialog topic={topic} open={deleting} onOpen={setDeleting} />
    </>
  );
}

import { isArchived, useArchive } from "@porcelain/client";
import type { Topic } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { ArchiveIcon, ArchiveRestoreIcon, CircleAlertIcon } from "@/ui/icons.ts";

export function ArchiveButton({
  topic,
  words,
  className,
  onArchive,
}: {
  topic: Pick<Topic, "id" | "title" | "archivedAt">;
  words?: "archive.undo" | "archive.bringBack" | undefined;
  className?: string;
  onArchive?: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const { mutate, isPending, isError } = useArchive(topic.id);
  const archived = isArchived(topic);
  const Icon = isError ? CircleAlertIcon : archived ? ArchiveRestoreIcon : ArchiveIcon;
  const shown = isError ? "app.retry" : words;
  const does = t(shown ?? (archived ? "archive.bringBack" : "archive.archive"));
  return (
    <IconButton
      label={`${does}: ${topic.title}`}
      tooltip={isError ? t("app.unexpectedError") : does}
      loading={isPending}
      onClick={() => {
        if (!archived) onArchive?.();
        mutate(!archived);
      }}
      className={`shrink-0 ${className ?? ""} ${shown ? "h-7 w-auto gap-1.5 bg-raised px-2 text-foreground opacity-100!" : ""}`}
    >
      <Icon className={isError ? "text-amber-ink" : ""} />
      {shown ? does : null}
    </IconButton>
  );
}

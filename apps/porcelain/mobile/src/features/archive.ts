import { isArchived, useArchive } from "@porcelain/client";
import type { Topic } from "@porcelain/contracts";
import { useLanguage } from "../language.ts";

export function useArchiving({ id, archivedAt }: Pick<Topic, "id" | "archivedAt">) {
  const { t } = useLanguage();
  const { mutate, isPending, isError } = useArchive(id);
  const archived = isArchived({ archivedAt });
  return {
    archived,
    working: isPending,
    failed: isError,
    does: t(archived ? "archive.bringBack" : "archive.archive"),
    glyph: isError ? "alert" : archived ? "bringBack" : "archive",
    change: () => mutate(!archived),
  } as const;
}

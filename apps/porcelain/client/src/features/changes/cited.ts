import type { Translate } from "@porcelain/i18n";
import { useChanges } from "./files.ts";

export const citedLooks = ["diff", "file"] as const;

export const citedLookChoice = (t: Translate) => ({
  label: t("proof.look"),
  options: [
    { value: "diff" as const, label: t("proof.look.diff") },
    { value: "file" as const, label: t("proof.look.file") },
  ],
});

export function useCitedFile(topicId: string, path: string) {
  const { data: changes, isLoading: waiting } = useChanges(topicId, "topic");
  return {
    changed: changes?.files.some((file) => file.path === path) ?? false,
    waiting,
  };
}

interface Lines {
  readonly from?: number | undefined;
  readonly to?: number | undefined;
  readonly side?: "before" | undefined;
}

export const citedAt = ({ from, to, side }: Lines) =>
  from === undefined ? undefined : { startLine: from, endLine: to ?? from, side };

import { type Patched, placeComments, useChanges, useComments } from "@porcelain/client";
import type { ChangeScope } from "@porcelain/contracts";
import { useLanguage } from "../../ui/index.ts";
import type { CodeNote, CodeRange } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";
import { useChosenLines } from "./chosen-lines.tsx";
import { useNoteWords } from "./note-words.ts";
import { useProofComments } from "./open-comment.ts";

function useOldPath(topicId: string, scope: ChangeScope, path: string) {
  const files = useChanges(topicId, scope).data?.files;
  return files?.find((file) => file.path === path)?.oldPath ?? null;
}

export function useLineNotes(patched: Patched, scope: ChangeScope) {
  const { t } = useLanguage();
  const { topicId, read } = useProofComments();
  const oldPath = useOldPath(topicId, scope, patched.path);
  const { chosen, press } = useChosenLines(patched, oldPath);
  const wordsOf = useNoteWords(topicId);
  const { comment } = usePlace().target;
  const canChoose = (side: CodeRange["side"]) => scope === "topic" || side === "after";
  const notes = placeComments(useComments(topicId), patched, oldPath)
    .filter(({ side }) => canChoose(side))
    .map(({ comment: written, side, startLine, endLine }): CodeNote => ({
      id: written.id,
      side,
      startLine,
      endLine,
      ...wordsOf(written),
    }));
  return {
    notes,
    list: {
      chosen,
      at: comment,
      lineHint: (line: string) => t("comment.line", { line }),
      onLine: (side: CodeRange["side"], line: number) => {
        if (canChoose(side)) press(side, line);
      },
      onNote: read,
    },
  };
}

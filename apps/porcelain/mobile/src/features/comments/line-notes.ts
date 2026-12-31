import {
  type Patched,
  placeAlerts,
  placeComments,
  useAlerts,
  useChanges,
  useComments,
} from "@porcelain/client";
import { type ChangeScope, isUndecidedAlert } from "@porcelain/contracts";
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
  const { target, choose } = usePlace();
  const canChoose = (side: CodeRange["side"]) => scope === "topic" || side === "after";
  const placed = placeComments(useComments(topicId), patched, oldPath).filter(({ side }) =>
    canChoose(side),
  );
  const alerts = useAlerts(t, topicId);
  const raised = scope === "topic" ? placeAlerts(alerts, patched.path, placed) : [];
  const notes = [
    ...raised.map(({ alert: { title, text, opinion }, side, startLine, endLine }): CodeNote => {
      const id = opinion?.id ?? text;
      const answered = opinion && !isUndecidedAlert(opinion) ? wordsOf(opinion) : undefined;
      const look = answered ?? { state: title, icon: "alert", tone: "amber" };
      return { id, side, startLine, endLine, ...look, words: text, isAlert: true };
    }),
    ...placed
      .filter(({ comment }) => !raised.some(({ alert }) => alert.opinion?.id === comment.id))
      .map(({ comment, side, startLine, endLine }): CodeNote => ({
        id: comment.id,
        side,
        startLine,
        endLine,
        ...wordsOf(comment),
      })),
  ];
  const alone = (id: string) =>
    raised.find(({ alert }) => !alert.opinion && alert.text === id)?.alert;
  return {
    notes,
    list: {
      chosen,
      at: target.comment,
      lineHint: (line: string) => t("comment.line", { line }),
      onLine: (side: CodeRange["side"], line: number) => {
        if (canChoose(side)) press(side, line);
      },
      onNote: (id: string) => {
        const alert = alone(id);
        if (!alert) return read(id);
        const { path, line, side } = alert;
        choose({ scope, path, from: line, side: side === "before" ? side : undefined });
      },
    },
  };
}

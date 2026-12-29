import {
  agentCalled,
  approvalWords,
  commentDelivery,
  newsOf,
  useCommentsBeingSent,
  useDeliveries,
  useTopic,
} from "@porcelain/client";
import { type Comment, isSettled } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import type { NoteWords } from "../../ui/index.ts";

const looks = {
  answered: { glyph: "comment", tone: "amber" },
  unsent: { glyph: "alert", tone: "amber" },
  open: { glyph: "comment", tone: "quiet" },
} as const;

export function useNoteWords(topicId: string) {
  const { t } = useLanguage();
  const topic = useTopic(topicId).data?.topic;
  const { data: deliveries = [] } = useDeliveries(topicId);
  const beingSent = useCommentsBeingSent(topicId);
  return (comment: Comment): NoteWords => {
    const last = comment.messages.at(-1);
    const said = last === comment.messages[0] && approvalWords(t, comment);
    const words = said || (last?.body.replaceAll("`", "").replaceAll(/\s+/g, " ") ?? "");
    if (isSettled(comment)) {
      return { words, state: t("comment.done"), glyph: "check", tone: "celadon" };
    }
    if (!topic) return { words, state: "", ...looks.open };
    const delivery = commentDelivery(t, topic, comment, deliveries, beingSent.has(comment.id));
    const state = delivery?.words ?? agentCalled(t, topic);
    return { words, state, ...looks[newsOf(comment, beingSent)] };
  };
}

import type { CommentTarget } from "@porcelain/contracts";
import { type Draft, drafts, useDrafts } from "../../kept.ts";

const isWritten = ({ body }: Draft) => body.trim() !== "";

function placeOf(target: CommentTarget) {
  if (target.on === "evidence") return `evidence ${target.evidenceId}`;
  if (target.on === "claim") return `claim ${target.claimId}`;
  if (target.on === "topic" && target.group) return `group ${target.group.title}`;
  if (target.on === "topic") return `topic ${target.commit ?? target.path ?? ""}`;
  return target.on === "lines" ? `lines ${target.path}` : target.on;
}

const isAt = (topicId: string, target: CommentTarget) => (draft: Draft) =>
  draft.topicId === topicId &&
  draft.target !== undefined &&
  placeOf(draft.target) === placeOf(target);

export async function startDraft(topicId: string, target: CommentTarget) {
  const all = (await drafts.saved()) ?? [];
  const known = all.find(isAt(topicId, target));
  const id = known?.id ?? `draft-${Date.now().toString(36)}`;
  const others = all.filter((draft) => draft !== known && isWritten(draft));
  void drafts.save([...others, { id, topicId, target, body: known?.body ?? "" }]);
  return id;
}

export function useDraft({ id, topicId }: Pick<Draft, "id" | "topicId">, start = "") {
  const all = useDrafts();
  const draft = all?.find((one) => one.id === id);
  const without = () => (drafts.current() ?? []).filter((one) => one.id !== id);
  return {
    loaded: all !== undefined,
    target: draft?.target,
    text: draft?.body ?? start,
    write: (body: string) =>
      void drafts.save([...without(), { id, topicId, target: draft?.target, body }]),
    remove: () => void drafts.save(without()),
  };
}

export const useUnfinished = (topicId: string) =>
  (useDrafts() ?? []).filter((draft) => draft.topicId === topicId && isWritten(draft));

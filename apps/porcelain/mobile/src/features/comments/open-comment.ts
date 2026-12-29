import type { CommentTarget } from "@porcelain/contracts";
import { useRouter } from "expo-router";
import { usePlace } from "../topic/place.ts";
import { startDraft } from "./drafts.ts";

export interface SheetParams {
  readonly topicId: string;
  readonly ids?: string;
  readonly draft?: string;
  readonly over?: "proof";
}

export function useCommentSheet(over?: "proof") {
  const router = useRouter();
  const open = (params: SheetParams) =>
    router.navigate({
      pathname: "/topics/[topicId]/comment",
      params: { ...params, ...(over ? { over } : {}) },
    });
  return {
    read: (topicId: string, ids: readonly string[]) => open({ topicId, ids: ids.join(" ") }),
    write: (topicId: string, target: CommentTarget) =>
      void startDraft(topicId, target).then((draft) => open({ topicId, draft })),
    resume: (topicId: string, draft: string) => open({ topicId, draft }),
  };
}

export function useProofComments() {
  const { topicId } = usePlace();
  const { read, write } = useCommentSheet("proof");
  return {
    topicId,
    read: (id: string) => read(topicId, [id]),
    write: (target: CommentTarget) => write(topicId, target),
  };
}

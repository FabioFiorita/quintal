import { forEvery, useTopic, useWriting, writeToWords } from "@porcelain/client";
import type { WrittenComment } from "@porcelain/client";
import type { ComponentProps } from "react";
import { useLanguage } from "../../language.ts";
import { MessageField } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";
import { useDraft } from "./drafts.ts";

export function Composer({
  ref,
  draft: id,
  topicId,
  about,
  also,
  start,
  onKept,
}: {
  ref: ComponentProps<typeof MessageField>["ref"];
  draft: string;
  topicId: string;
  about: Omit<WrittenComment, "body">;
  also?: readonly string[];
  start?: string | undefined;
  onKept?: () => void;
}) {
  const { t } = useLanguage();
  const draft = useDraft({ id, topicId }, start);
  const { data: detail } = useTopic(topicId);
  const { saving, error, send } = useWriting(topicId);
  const isReply = about.commentId && start === undefined;
  const write = isReply ? t("comment.reply") : writeToWords(t, detail?.topic);
  if (!draft.loaded) return null;
  return (
    <>
      {error ? <Failure error={error} /> : null}
      <MessageField
        ref={ref}
        labels={{ message: write, send: t("comment.send") }}
        placeholder={write}
        returnKey="newLine"
        text={draft.text}
        sending={saving}
        onChange={draft.write}
        onSend={() =>
          send({ ...about, body: forEvery(t, draft.text.trim(), also ?? []) }, () => {
            draft.remove();
            onKept?.();
          })
        }
      />
    </>
  );
}

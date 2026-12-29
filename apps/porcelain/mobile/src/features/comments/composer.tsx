import { useWriting } from "@porcelain/client";
import type { WrittenComment } from "@porcelain/client";
import type { ComponentProps } from "react";
import { useLanguage } from "../../language.ts";
import { MessageField, Note } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";
import { useDraft } from "./drafts.ts";

export function Composer({
  ref,
  draft: id,
  topicId,
  about,
  start,
  onKept,
}: {
  ref: ComponentProps<typeof MessageField>["ref"];
  draft: string;
  topicId: string;
  about: Omit<WrittenComment, "body">;
  start?: string | undefined;
  onKept?: () => void;
}) {
  const { t } = useLanguage();
  const draft = useDraft({ id, topicId }, start);
  const { saving, error, send } = useWriting(topicId);
  const write = t(about.commentId && start === undefined ? "comment.reply" : "comment.write");
  if (!draft.loaded) return null;
  return (
    <>
      {error ? (
        <Note>
          <Failure error={error} />
        </Note>
      ) : null}
      <MessageField
        ref={ref}
        labels={{ message: write, send: t("comment.send") }}
        placeholder={write}
        returnKey="newLine"
        text={draft.text}
        sending={saving}
        onChange={draft.write}
        onSend={() =>
          send({ ...about, body: draft.text.trim() }, () => {
            draft.remove();
            onKept?.();
          })
        }
      />
    </>
  );
}

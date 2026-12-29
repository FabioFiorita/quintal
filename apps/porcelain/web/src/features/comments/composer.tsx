import { forEvery, useTopic, useWriting, writeToWords } from "@porcelain/client";
import type { WrittenComment } from "@porcelain/client";
import type { ReactNode } from "react";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { SendIcon } from "@/ui/icons.ts";
import { CommentBox } from "./comment-box.tsx";

export function Composer({
  about,
  also,
  ...box
}: {
  about: Omit<WrittenComment, "body">;
  also?: readonly string[] | undefined;
  draft: string;
  start?: string | undefined;
  onClose: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { data: detail } = useTopic(topicId);
  const { saving, error, send } = useWriting(topicId);
  return (
    <CommentBox
      {...box}
      asks={writeToWords(t, detail?.topic)}
      saving={saving}
      error={error}
      onSubmit={(body, onDone) => send({ ...about, body: forEvery(t, body, also ?? []) }, onDone)}
      submit={
        <>
          <SendIcon aria-hidden="true" />
          {t("comment.send")}
        </>
      }
    />
  );
}

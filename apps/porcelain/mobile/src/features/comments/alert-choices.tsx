import { useIsComputerOff, useSettleComment, useWriting } from "@porcelain/client";
import type { Comment } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { Button, Even, useLanguage } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";

export function AlertChoices({
  comment: { id, topicId, target },
  onLeft,
  children,
}: {
  comment: Comment;
  onLeft?: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const isOff = useIsComputerOff(topicId);
  const { saving, error, send } = useWriting(topicId);
  const settle = useSettleComment(topicId);
  const problem = error ?? settle.error;
  if (isOff) return children;
  return (
    <>
      {problem ? <Failure error={problem} /> : null}
      <Even>
        <Button
          size="compact"
          label={t("alert.fix")}
          loading={saving}
          onPress={() => send({ commentId: id, target, body: t("alert.fix.said") }, () => {})}
        />
        <Button
          kind="secondary"
          size="compact"
          label={t("alert.leave")}
          loading={settle.isPending}
          onPress={() =>
            settle.mutate({ commentId: id, done: true }, onLeft ? { onSuccess: onLeft } : {})
          }
        />
        {children}
      </Even>
    </>
  );
}

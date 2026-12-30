import { topicTitle, useRemoveReview } from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import { useNavigate, useParams } from "@tanstack/react-router";
import { Failure } from "@/features/loaded.tsx";
import { Ask } from "@/features/ask.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Notice } from "@/ui/notice.tsx";

export function DeleteDialog({
  topic,
  open,
  onOpen,
}: {
  topic: ListedTopic;
  open: boolean;
  onOpen: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { topicId } = useParams({ strict: false });
  const { mutate, isPending, error } = useRemoveReview(topic.id);
  const leave = () => {
    onOpen(false);
    if (topicId === topic.id) void navigate({ to: "/", replace: true });
  };
  return (
    <Ask
      open={open}
      onOpenChange={onOpen}
      title={t("delete.title", { title: topicTitle(topic) })}
      body={t("delete.body")}
      problem={
        error ? (
          <Notice>
            <Failure error={error} />
          </Notice>
        ) : null
      }
    >
      <Button
        variant="destructive"
        loading={isPending}
        onClick={() => mutate(undefined, { onSuccess: leave })}
      >
        {t("delete.confirm")}
      </Button>
    </Ask>
  );
}

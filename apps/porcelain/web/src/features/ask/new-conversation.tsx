import { useConversation, useStartConversation } from "@porcelain/client";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { NewIcon } from "@/ui/icons.ts";

export function NewConversation({ projectId, topicId }: { projectId: string; topicId?: string }) {
  const { t } = useLanguage();
  const { data } = useConversation(projectId, topicId);
  const start = useStartConversation(projectId);
  if (!data || data.questions.length === 0) return null;
  return (
    <Button compact loading={start.isPending} onClick={() => start.mutate()} className="shrink-0">
      <NewIcon aria-hidden="true" />
      {t("ask.new")}
    </Button>
  );
}

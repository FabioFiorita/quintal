import { useRemoveProject, useTopics } from "@porcelain/client";
import type { Project } from "@porcelain/contracts";
import { useNavigate, useParams } from "@tanstack/react-router";
import { Ask } from "@/features/ask.tsx";
import { useCounts } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Notice } from "@/ui/notice.tsx";

export function RemoveProjectDialog({
  project: { id, name },
  open,
  onOpen,
}: {
  project: Project;
  open: boolean;
  onOpen: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const navigate = useNavigate();
  const { projectId, topicId } = useParams({ strict: false });
  const reviews = (useTopics().data ?? []).filter((topic) => topic.projectId === id);
  const { mutateAsync, isPending, error } = useRemoveProject(id);
  const isShown = projectId === id || reviews.some((topic) => topic.id === topicId);
  const remove = () =>
    void mutateAsync().then(
      () => {
        onOpen(false);
        if (isShown) void navigate({ to: "/", replace: true });
      },
      () => {},
    );
  return (
    <Ask
      open={open}
      onOpenChange={onOpen}
      title={t("project.remove.title", { project: name })}
      body={counts.removed(reviews.length)}
      problem={
        error ? (
          <Notice>
            <Failure error={error} />
          </Notice>
        ) : null
      }
    >
      <Button variant="destructive" loading={isPending} onClick={remove}>
        {t("project.remove")}
      </Button>
    </Ask>
  );
}

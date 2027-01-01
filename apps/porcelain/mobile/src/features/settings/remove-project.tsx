import { failureWords, useProjects, useRemoveProject, useTopics } from "@porcelain/client";
import { useRouter } from "expo-router";
import { Button, tellProblem, useAskFirst, useLanguage } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";

export function RemoveProject({ projectId }: { projectId: string }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const router = useRouter();
  const ask = useAskFirst();
  const project = (useProjects().data ?? []).find(({ id }) => id === projectId);
  const reviews = (useTopics().data ?? []).filter((topic) => topic.projectId === projectId);
  const { mutateAsync, isPending } = useRemoveProject(projectId);
  if (!project) return null;
  const remove = () =>
    void mutateAsync().then(
      () => router.dismissTo("/"),
      (error: unknown) => tellProblem(t, t(failureWords(error).word)),
    );
  return (
    <Button
      kind="danger"
      label={t("project.remove")}
      loading={isPending}
      onPress={() =>
        ask(t("project.remove.title", { project: project.name }), counts.removed(reviews.length), {
          label: t("project.remove"),
          danger: true,
          onPress: remove,
        })
      }
    />
  );
}

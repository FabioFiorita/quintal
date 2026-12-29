import { useProjects, useTopics } from "@porcelain/client";
import { useParams } from "@tanstack/react-router";
import { useKept } from "@/ui/hooks/use-kept.ts";

const everyProject = "all";

export const useHasRail = () => (useProjects().data ?? []).length > 1;

export function useChosenProject() {
  const projects = useProjects().data ?? [];
  const [kept, keep] = useKept("porcelain.sidebar.project", [
    everyProject,
    ...projects.map(({ id }) => id),
  ]);
  return {
    chosen: projects.find(({ id }) => id === kept),
    choose: (id: string | undefined) => keep(id ?? everyProject),
  };
}

export function useProjectInView() {
  const projects = useProjects().data ?? [];
  const topics = useTopics().data ?? [];
  const { chosen } = useChosenProject();
  const { projectId, topicId } = useParams({ strict: false });
  const ofTopic = topics.find(({ id }) => id === topicId)?.projectId;
  return chosen?.id ?? projectId ?? ofTopic ?? projects[0]?.id;
}

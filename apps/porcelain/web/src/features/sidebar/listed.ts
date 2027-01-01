import { useProjects, useTopics } from "@porcelain/client";
import { useParams } from "@tanstack/react-router";
import { keepIn, useKept } from "@/ui/hooks/use-kept.ts";
import { openDock } from "./dock.ts";

const everyProject = "all";
const projectKey = "porcelain.sidebar.project";
const withoutReviewKey = "porcelain.withoutReview";

export const useHasRail = () => (useProjects().data ?? []).length > 1;

export function useChosenProject() {
  const projects = useProjects().data ?? [];
  const [kept, keep] = useKept(projectKey, [everyProject, ...projects.map(({ id }) => id)]);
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

export function useWithoutReviewRow() {
  const [kept, keep] = useKept(withoutReviewKey, ["closed", "open"]);
  return [kept === "open", (open: boolean) => keep(open ? "open" : "closed")] as const;
}

export function showWithoutReview(projectId?: string) {
  if (projectId) keepIn(projectKey, projectId);
  keepIn(withoutReviewKey, "open");
  openDock();
}

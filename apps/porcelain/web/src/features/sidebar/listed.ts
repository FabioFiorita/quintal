import { useProjects } from "@porcelain/client";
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

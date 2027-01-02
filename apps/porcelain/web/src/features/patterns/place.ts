import { codeRoute } from "@/features/code/place.ts";

const tab = "patterns";

export function usePatternsPlace() {
  const { projectId } = codeRoute.useParams();
  const { area, pattern, way } = codeRoute.useSearch();
  const navigate = codeRoute.useNavigate();
  return {
    projectId,
    area,
    pattern,
    way,
    openStart: () => void navigate({ search: { tab } }),
    openArea: (next: string) => void navigate({ search: { tab, area: next } }),
    openPattern: (next: number, nextWay?: number) =>
      void navigate({
        search: { tab, area, pattern: next, way: nextWay },
        replace: pattern !== undefined,
      }),
    closePattern: () => void navigate({ search: { tab, area }, replace: true }),
  };
}

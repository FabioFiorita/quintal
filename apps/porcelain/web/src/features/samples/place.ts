import { codeRoute } from "@/features/code/place.ts";

export interface OpenFile {
  readonly area: string;
  readonly part: string;
  readonly path: string;
}

const tab = "samples";

export function useSamplesPlace() {
  const { projectId } = codeRoute.useParams();
  const { area, part, path } = codeRoute.useSearch();
  const navigate = codeRoute.useNavigate();
  return {
    projectId,
    area,
    part,
    path,
    openArea: (next: string) => void navigate({ search: { tab, area: next } }),
    openFile: (next: OpenFile) =>
      void navigate({ search: { tab, ...next }, replace: path !== undefined }),
    closeFile: () => void navigate({ search: { tab, area }, replace: true }),
  };
}

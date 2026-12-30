import { getRouteApi } from "@tanstack/react-router";
import { z } from "zod";

const text = z.string().trim().min(1).max(1024).optional().catch(undefined);

export const samplesPlaceSchema = z.object({ area: text, part: text, path: text });

export interface OpenFile {
  readonly area: string;
  readonly part: string;
  readonly path: string;
}

const route = getRouteApi("/_signedIn/_shell/projects/$projectId/samples");

export function useSamplesPlace() {
  const { projectId } = route.useParams();
  const { area, part, path } = route.useSearch();
  const navigate = route.useNavigate();
  return {
    projectId,
    area,
    part,
    path,
    openArea: (next: string) => void navigate({ search: { area: next } }),
    openFile: (next: OpenFile) => void navigate({ search: next, replace: path !== undefined }),
    closeFile: () => void navigate({ search: { area }, replace: true }),
  };
}

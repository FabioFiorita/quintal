import { getRouteApi } from "@tanstack/react-router";
import { z } from "zod";

const text = z.string().trim().min(1).max(1024).optional().catch(undefined);

const position = z.int().min(0).optional().catch(undefined);

export const codePlaceSchema = z.object({
  tab: z.literal("patterns").optional().catch(undefined),
  area: text,
  pattern: position,
  way: position,
  path: text,
});

export const codeRoute = getRouteApi("/_signedIn/_shell/projects/$projectId/code");

export function useCodePlace() {
  const { projectId } = codeRoute.useParams();
  const { tab, path } = codeRoute.useSearch();
  const navigate = codeRoute.useNavigate();
  return {
    projectId,
    tab: tab ?? ("files" as const),
    path,
    openTab: (next: "files" | "patterns") =>
      void navigate({ search: next === "patterns" ? { tab: next } : {} }),
    openFile: (next: string) =>
      void navigate({ search: { path: next }, replace: path !== undefined }),
    closeFile: () => void navigate({ search: {}, replace: true }),
  };
}

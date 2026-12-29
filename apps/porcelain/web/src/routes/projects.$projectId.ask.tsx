import { createFileRoute } from "@tanstack/react-router";
import { ProjectPage } from "@/features/ask/project-page.tsx";
import { placeSchema } from "@/features/topic/place.ts";

export const Route = createFileRoute("/projects/$projectId/ask")({
  validateSearch: placeSchema.pick({ path: true, from: true, to: true, at: true, commit: true }),
  component: ProjectPage,
});

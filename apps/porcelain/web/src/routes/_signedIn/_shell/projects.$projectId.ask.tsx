import { createFileRoute, redirect } from "@tanstack/react-router";
import { showWithoutReview } from "@/features/sidebar/listed.ts";

export const Route = createFileRoute("/_signedIn/_shell/projects/$projectId/ask")({
  beforeLoad: ({ params }) => {
    showWithoutReview(params.projectId);
    throw redirect({ to: "/", replace: true });
  },
});

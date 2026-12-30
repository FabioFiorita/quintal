import { createFileRoute, redirect } from "@tanstack/react-router";
import { placeSchema } from "@/features/topic/place.ts";

export const Route = createFileRoute("/_signedIn/_shell/topics/$topicId/$view")({
  validateSearch: placeSchema,
  beforeLoad: ({ params: { topicId }, search }) => {
    throw redirect({
      to: "/topics/$topicId/review",
      params: { topicId },
      search: { ...search, commit: undefined },
      replace: true,
    });
  },
});

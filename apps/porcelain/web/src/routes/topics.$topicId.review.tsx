import { createFileRoute } from "@tanstack/react-router";
import { placeSchema } from "@/features/topic/place.ts";
import { TopicPage } from "@/features/topic/topic-page.tsx";

export const Route = createFileRoute("/topics/$topicId/review")({
  validateSearch: placeSchema,
  component: TopicPage,
});

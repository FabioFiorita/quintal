import { createFileRoute } from "@tanstack/react-router";
import { sampleTopicId } from "@/features/sample/sample-client.ts";
import { placeSchema } from "@/features/topic/place.ts";
import { TopicPage } from "@/features/topic/topic-page.tsx";

export const Route = createFileRoute("/topics/$topicId/review")({
  validateSearch: placeSchema,
  loader: ({ context: { readAhead }, params: { topicId } }) => {
    if (topicId !== sampleTopicId) readAhead(topicId);
  },
  staleTime: Infinity,
  component: TopicPage,
});

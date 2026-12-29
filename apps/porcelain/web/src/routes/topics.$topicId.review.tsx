import { createFileRoute, redirect } from "@tanstack/react-router";
import { sampleTopicId } from "@/features/sample/sample-client.ts";
import { leaveReview, placeToReturnTo } from "@/features/topic/kept-place.ts";
import { placeSchema } from "@/features/topic/place.ts";
import { TopicPage } from "@/features/topic/topic-page.tsx";

export const Route = createFileRoute("/topics/$topicId/review")({
  validateSearch: placeSchema,
  beforeLoad: ({ params, search, preload }) => {
    const kept = preload ? undefined : placeToReturnTo(params.topicId, search);
    if (kept) {
      throw redirect({ to: "/topics/$topicId/review", params, search: kept, replace: true });
    }
  },
  onLeave: leaveReview,
  loader: ({ context: { readAhead }, params: { topicId } }) => {
    if (topicId !== sampleTopicId) readAhead(topicId);
  },
  staleTime: Infinity,
  component: TopicPage,
});

import { createFileRoute, notFound } from "@tanstack/react-router";
import { placeSchema } from "@/features/topic/place.ts";
import { TopicPage } from "@/features/topic/topic-page.tsx";
import { views } from "@/features/topic/views.ts";

export const Route = createFileRoute("/topics/$topicId/$view")({
  validateSearch: placeSchema,
  params: {
    parse: ({ topicId, view: asked }) => {
      const view = views.find((one) => one === asked);
      if (!view) throw notFound();
      return { topicId, view };
    },
  },
  component: TopicPage,
});

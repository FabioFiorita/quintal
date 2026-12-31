import { createFileRoute } from "@tanstack/react-router";
import { samplesPlaceSchema } from "@/features/samples/place.ts";
import { SamplesPage } from "@/features/samples/samples-page.tsx";

export const Route = createFileRoute("/_signedIn/_shell/projects/$projectId/samples")({
  validateSearch: samplesPlaceSchema,
  component: SamplesPage,
  staticData: { screen: "samples" },
});

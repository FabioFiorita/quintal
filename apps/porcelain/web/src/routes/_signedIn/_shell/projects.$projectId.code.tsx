import { createFileRoute } from "@tanstack/react-router";
import { CodePage } from "@/features/code/code-page.tsx";
import { codePlaceSchema } from "@/features/code/place.ts";

export const Route = createFileRoute("/_signedIn/_shell/projects/$projectId/code")({
  validateSearch: codePlaceSchema,
  component: CodePage,
  staticData: { screen: "code" },
});

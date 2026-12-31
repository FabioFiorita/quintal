import { createFileRoute } from "@tanstack/react-router";
import { AskPage } from "@/features/asking/ask-page.tsx";

export const Route = createFileRoute("/_signedIn/_shell/projects/$projectId/ask")({
  component: AskPage,
  staticData: { screen: "ask" },
});

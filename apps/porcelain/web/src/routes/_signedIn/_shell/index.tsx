import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/features/home-page.tsx";

export const Route = createFileRoute("/_signedIn/_shell/")({
  component: HomePage,
  staticData: { screen: "reviews" },
});

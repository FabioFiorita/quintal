import { createFileRoute } from "@tanstack/react-router";
import { LinkPage } from "@/features/account/link-page.tsx";

export const Route = createFileRoute("/_signedIn/link/$code")({
  component: LinkPage,
  staticData: { screen: "link" },
});

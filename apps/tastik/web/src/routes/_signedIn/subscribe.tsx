import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { PaywallScreen } from "../../features/paywall/screen.tsx";
import { returnTo } from "@quintal/web";

export const Route = createFileRoute("/_signedIn/subscribe")({
  validateSearch: z.object({ next: returnTo }),
  component: PaywallScreen,
  staticData: { screen: "paywall" },
});

import { createFileRoute } from "@tanstack/react-router";
import { AccountScreen } from "../../features/account/screen.tsx";

export const Route = createFileRoute("/_signedIn/account")({
  component: AccountScreen,
  staticData: { screen: "account" },
});

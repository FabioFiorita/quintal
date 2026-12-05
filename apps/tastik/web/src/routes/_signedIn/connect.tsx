import { createFileRoute } from "@tanstack/react-router";
import { ConnectScreen } from "../../features/assistants/connect-screen.tsx";

export const Route = createFileRoute("/_signedIn/connect")({
  component: ConnectScreen,
  staticData: { screen: "connect" },
});

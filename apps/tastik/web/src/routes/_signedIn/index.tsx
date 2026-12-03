import { createFileRoute } from "@tanstack/react-router";
import { ListsScreen } from "../../features/lists/screen.tsx";

export const Route = createFileRoute("/_signedIn/")({
  component: ListsScreen,
  staticData: { screen: "lists" },
});

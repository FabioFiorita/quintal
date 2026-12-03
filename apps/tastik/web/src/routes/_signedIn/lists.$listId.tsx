import { createFileRoute } from "@tanstack/react-router";
import { ListScreen } from "../../features/list/screen.tsx";

export const Route = createFileRoute("/_signedIn/lists/$listId")({
  component: ListScreen,
  staticData: { screen: "list" },
});

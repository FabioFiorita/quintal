import { createFileRoute } from "@tanstack/react-router";
import { ListScreen } from "../features/list/screen.tsx";

export const Route = createFileRoute("/lists/$listId")({
  component: ListScreen,
  staticData: { screen: "list" },
});

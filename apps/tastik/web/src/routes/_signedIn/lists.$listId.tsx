import { createFileRoute } from "@tanstack/react-router";
import { rememberOpenList } from "../../features/lists/last-list.ts";
import { ListScreen } from "../../features/list/screen.tsx";

export const Route = createFileRoute("/_signedIn/lists/$listId")({
  onEnter: ({ context, params }) => rememberOpenList(context, params.listId),
  component: ListScreen,
  staticData: { screen: "list" },
});

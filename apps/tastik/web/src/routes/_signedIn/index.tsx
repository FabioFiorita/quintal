import { createFileRoute, redirect } from "@tanstack/react-router";
import { listToReopen } from "../../features/lists/last-list.ts";
import { startsOnPaywall } from "../../features/paywall/entry.ts";
import { ListsScreen } from "../../features/lists/screen.tsx";

export const Route = createFileRoute("/_signedIn/")({
  beforeLoad: async ({ context }) => {
    if (await startsOnPaywall(context)) throw redirect({ to: "/subscribe" });
    if (!context.isLaunching()) return;
    const listId = await listToReopen(context);
    if (listId !== undefined) throw redirect({ to: "/lists/$listId", params: { listId } });
  },
  component: ListsScreen,
  staticData: { screen: "lists" },
});

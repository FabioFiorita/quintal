import { createFileRoute, redirect } from "@tanstack/react-router";
import { listToReopen } from "../../../features/lists/last-list.ts";
import { starterListJustMade } from "../../../features/onboarding/made-list.ts";
import { firstScreen } from "../../../features/paywall/entry.ts";
import { ListsScreen } from "../../../features/lists/screen.tsx";
import { warmLastList } from "../../-warm.ts";

export const Route = createFileRoute("/_signedIn/_workspace/")({
  beforeLoad: async ({ context, preload }) => {
    if (preload) return;
    if (context.isLaunching()) warmLastList(context);
    const first = await firstScreen(context);
    if (first === "paywall") throw redirect({ to: "/subscribe" });
    if (first === "onboarding") throw redirect({ to: "/welcome" });
    const made = await starterListJustMade(context);
    if (made) {
      throw redirect({
        to: "/lists/$listId",
        params: { listId: made.id },
        search: { started: true },
      });
    }
    if (!context.isLaunching()) return;
    const listId = await listToReopen(context);
    if (listId !== undefined) throw redirect({ to: "/lists/$listId", params: { listId } });
  },
  component: ListsScreen,
  staticData: { screen: "lists" },
});

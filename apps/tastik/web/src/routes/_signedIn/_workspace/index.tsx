import { createFileRoute, redirect } from "@tanstack/react-router";
import { listToReopen } from "../../../features/lists/last-list.ts";
import { starterListJustMade } from "../../../features/onboarding/made-list.ts";
import { firstScreen } from "../../../features/paywall/entry.ts";
import { ListsScreen } from "../../../features/lists/screen.tsx";
import { invitedSearch } from "../../../invited.ts";
import { warmLaunch } from "../../-warm.ts";

export const Route = createFileRoute("/_signedIn/_workspace/")({
  validateSearch: invitedSearch,
  beforeLoad: async ({ context, preload, search }) => {
    if (preload) return;
    const lastList = context.isLaunching() && !search.invited ? listToReopen(context) : undefined;
    if (lastList) warmLaunch(context);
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
    const listId = await lastList;
    if (listId !== undefined) throw redirect({ to: "/lists/$listId", params: { listId } });
  },
  component: ListsScreen,
  staticData: { screen: "lists" },
});

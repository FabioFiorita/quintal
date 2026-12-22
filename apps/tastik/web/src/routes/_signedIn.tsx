import { createFileRoute, redirect } from "@tanstack/react-router";
import { unconfirmedScreen } from "../features/paywall/entry.ts";
import { currentSession } from "../features/verify-email/session.ts";
import { invitedSearch } from "../invited.ts";

export const Route = createFileRoute("/_signedIn")({
  beforeLoad: async ({ context, location }) => {
    const session = await currentSession(context);
    if (!session) {
      if (location.pathname === "/") {
        throw redirect({ to: "/welcome", search: invitedSearch.parse(location.search) });
      }
      throw redirect({ to: "/sign-in", search: { next: location.href } });
    }
    if (!session.account.emailVerified) {
      if ((await unconfirmedScreen(context)) === "onboarding") throw redirect({ to: "/welcome" });
      throw redirect({ to: "/verify-email", search: { next: location.href } });
    }
  },
});

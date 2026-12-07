import { createFileRoute, redirect } from "@tanstack/react-router";
import { currentSession } from "../features/verify-email/session.ts";

export const Route = createFileRoute("/_signedIn")({
  beforeLoad: async ({ context, location }) => {
    const session = await currentSession(context);
    if (!session) {
      if (location.pathname === "/") throw redirect({ to: "/welcome" });
      throw redirect({ to: "/sign-in", search: { next: location.href } });
    }
    if (!session.account.emailVerified) {
      throw redirect({ to: "/verify-email", search: { next: location.href } });
    }
  },
});

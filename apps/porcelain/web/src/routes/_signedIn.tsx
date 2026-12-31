import { porcelainOnboarding } from "@porcelain/client";
import { reachedAccount } from "@quintal/onboarding/contracts";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { currentSession } from "@/features/account/current-session.ts";

export const Route = createFileRoute("/_signedIn")({
  beforeLoad: async ({ context, location }) => {
    const session = await currentSession(context);
    if (session?.account.emailVerified) return;
    const inFirstRun = session
      ? reachedAccount(porcelainOnboarding, await context.onboarding.saved())
      : location.pathname === "/";
    if (inFirstRun) throw redirect({ to: "/welcome" });
    throw redirect({
      to: session ? "/verify-email" : "/sign-in",
      search: { next: location.href },
    });
  },
});

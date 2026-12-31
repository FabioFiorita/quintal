import { createFileRoute, redirect } from "@tanstack/react-router";
import { currentSession } from "@/features/account/current-session.ts";

export const Route = createFileRoute("/_signedIn")({
  beforeLoad: async ({ context, location }) => {
    const session = await currentSession(context);
    if (session?.account.emailVerified) return;
    throw redirect({
      to: session ? "/verify-email" : "/sign-in",
      search: { next: location.href },
    });
  },
});

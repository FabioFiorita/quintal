import { sessionQueryOptions } from "@tastik/client";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { unconfirmedScreen } from "../features/paywall/entry.ts";
import { VerifyEmailScreen } from "../features/verify-email/screen.tsx";
import { returnTo } from "../return-to.ts";

export const Route = createFileRoute("/verify-email")({
  validateSearch: z.object({ next: returnTo }),
  beforeLoad: async ({ context, search }) => {
    const session = await context.queryClient.query({
      ...sessionQueryOptions(context.client),
      staleTime: "static",
    });
    if (!session) throw redirect({ to: "/sign-in", search: { next: search.next } });
    if (session.account.emailVerified) throw redirect({ href: search.next ?? "/" });
    if ((await unconfirmedScreen(context)) === "onboarding") throw redirect({ to: "/welcome" });
  },
  component: VerifyEmailScreen,
  staticData: { screen: "verify_email" },
});

import { returnTo } from "@quintal/web";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { currentSession } from "@/features/account/current-session.ts";
import { VerifyEmailPage } from "@/features/account/verify-email-page.tsx";

export const Route = createFileRoute("/verify-email")({
  validateSearch: z.object({ next: returnTo }),
  beforeLoad: async ({ context, search }) => {
    const session = await currentSession(context);
    if (!session) throw redirect({ to: "/sign-in", search, replace: true });
    if (session.account.emailVerified) {
      throw redirect({ href: search.next ?? "/", replace: true });
    }
  },
  component: VerifyEmailPage,
  staticData: { screen: "verify_email" },
});

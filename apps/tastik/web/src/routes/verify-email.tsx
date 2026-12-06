import { sessionQueryOptions } from "@tastik/client";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { VerifyEmailScreen } from "../features/verify-email/screen.tsx";
import { returnTo } from "../return-to.ts";

export const Route = createFileRoute("/verify-email")({
  validateSearch: z.object({ next: returnTo }),
  beforeLoad: async ({ context, search }) => {
    const session = await context.queryClient.ensureQueryData(sessionQueryOptions(context.client));
    if (!session) throw redirect({ to: "/sign-in", search: { next: search.next } });
    if (session.account.emailVerified) throw redirect({ href: search.next ?? "/" });
  },
  component: VerifyEmailScreen,
  staticData: { screen: "verify_email" },
});

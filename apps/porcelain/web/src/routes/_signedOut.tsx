import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { currentSession } from "@/features/account/current-session.ts";
import { returnTo } from "@/features/account/return-to.ts";

export const Route = createFileRoute("/_signedOut")({
  validateSearch: z.object({ next: returnTo }),
  beforeLoad: async ({ context, search }) => {
    if (await currentSession(context)) throw redirect({ href: search.next ?? "/", replace: true });
  },
});

import { returnTo } from "@quintal/web";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { currentSession } from "@/features/account/current-session.ts";

export const Route = createFileRoute("/_signedOut")({
  validateSearch: z.object({ next: returnTo, ended: z.boolean().optional().catch(undefined) }),
  beforeLoad: async ({ context, search }) => {
    if (await currentSession(context)) throw redirect({ href: search.next ?? "/", replace: true });
  },
});

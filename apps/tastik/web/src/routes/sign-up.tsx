import { sessionQueryOptions } from "@tastik/client";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { SignUpScreen } from "../features/sign-up/screen.tsx";
import { returnTo } from "../return-to.ts";

export const Route = createFileRoute("/sign-up")({
  validateSearch: z.object({ next: returnTo }),
  beforeLoad: async ({ context, search }) => {
    const session = await context.queryClient.ensureQueryData(sessionQueryOptions(context.client));
    if (session) throw redirect({ href: search.next ?? "/" });
  },
  component: SignUpScreen,
  staticData: { screen: "sign_up" },
});

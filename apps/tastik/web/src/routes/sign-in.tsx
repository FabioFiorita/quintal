import { sessionQueryOptions } from "@tastik/client";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { SignInScreen } from "../features/sign-in/screen.tsx";
import { returnTo } from "../return-to.ts";

const search = z.object({
  next: returnTo,
  ended: z.boolean().optional().catch(undefined),
});

export const Route = createFileRoute("/sign-in")({
  validateSearch: search,
  beforeLoad: async ({ context, search }) => {
    const session = await context.queryClient.query({
      ...sessionQueryOptions(context.client),
      staleTime: "static",
    });
    if (session) throw redirect({ href: search.next ?? "/" });
  },
  component: SignInScreen,
  staticData: { screen: "sign_in" },
});

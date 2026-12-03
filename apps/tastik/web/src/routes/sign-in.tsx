import { sessionQueryOptions } from "@tastik/client";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { SignInScreen } from "../features/sign-in/screen.tsx";

const search = z.object({
  next: z
    .string()
    .regex(/^\/(?![/\\])/)
    .optional()
    .catch(undefined),
  ended: z.boolean().optional().catch(undefined),
});

export const Route = createFileRoute("/sign-in")({
  validateSearch: search,
  beforeLoad: async ({ context, search }) => {
    const session = await context.queryClient.ensureQueryData(sessionQueryOptions(context.client));
    if (session) throw redirect({ href: search.next ?? "/" });
  },
  component: SignInScreen,
  staticData: { screen: "sign_in" },
});

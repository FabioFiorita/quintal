import { sessionQueryOptions } from "@tastik/client";
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_signedIn")({
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.ensureQueryData(sessionQueryOptions(context.client));
    if (!session) throw redirect({ to: "/sign-in", search: { next: location.href } });
  },
});

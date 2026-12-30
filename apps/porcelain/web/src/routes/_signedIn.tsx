import { useSession } from "@porcelain/client";
import { useWhenReady } from "@quintal/ui/web";
import { createFileRoute, Outlet, redirect, useRouter } from "@tanstack/react-router";
import { currentSession } from "@/features/account/current-session.ts";

export const Route = createFileRoute("/_signedIn")({
  beforeLoad: async ({ context, location }) => {
    if (await currentSession(context)) return;
    throw redirect({ to: "/sign-in", search: { next: location.href } });
  },
  component: SignedIn,
});

function SignedIn() {
  const isSignedOut = useSession().data === null;
  const router = useRouter();
  useWhenReady(isSignedOut || undefined, () => void router.invalidate());
  return isSignedOut ? null : <Outlet />;
}

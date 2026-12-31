import { porcelain } from "@porcelain/client";
import { useWhenReady } from "@quintal/ui/web";
import { createFileRoute, Outlet, redirect, useRouter } from "@tanstack/react-router";
import { currentSession } from "@/features/account/current-session.ts";

export const Route = createFileRoute("/_signedIn")({
  beforeLoad: async ({ context, location }) => {
    const session = await currentSession(context);
    if (session?.account.emailVerified) return;
    throw redirect({
      to: session ? "/verify-email" : "/sign-in",
      search: { next: location.href },
    });
  },
  component: SignedIn,
});

function SignedIn() {
  const isSignedOut = porcelain.useSession().data === null;
  const router = useRouter();
  useWhenReady(isSignedOut || undefined, () => void router.invalidate());
  return isSignedOut ? null : <Outlet />;
}

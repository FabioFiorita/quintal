import { useResendVerification, useSession, useSignOut } from "@porcelain/client";
import { VerifyEmailScreen } from "@quintal/auth/web";
import { useWhenReady } from "@quintal/ui/web";
import { useRouter } from "@tanstack/react-router";
import { Frame } from "@/features/frame.tsx";
import { useAccountProduct } from "./product.ts";

export function VerifyEmailPage() {
  const router = useRouter();
  const session = useSession();
  const goOn = () => void router.invalidate();
  const waits = session.data?.account.emailVerified === false;
  useWhenReady(waits ? undefined : "confirmed", goOn);
  return (
    <VerifyEmailScreen
      pages={{ product: useAccountProduct(), Page: Frame }}
      session={session}
      resendVerification={useResendVerification()}
      signOut={useSignOut()}
      onSignedOut={goOn}
    />
  );
}

import { VerifyEmailScreen as SharedVerifyEmailScreen } from "@quintal/auth/mobile";
import { useResendVerification, useSession, useSignOut } from "@tastik/client";
import type { ReactNode } from "react";
import { useAccountScreenProduct } from "../account/product.ts";

export function VerifyEmailScreen({ progress }: { progress?: ReactNode }) {
  return (
    <SharedVerifyEmailScreen
      progress={progress}
      product={useAccountScreenProduct()}
      session={useSession()}
      resendVerification={useResendVerification()}
      signOut={useSignOut()}
    />
  );
}

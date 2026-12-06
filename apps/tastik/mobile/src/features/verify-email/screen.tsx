import { VerifyEmailScreen as SharedVerifyEmailScreen } from "@quintal/auth/mobile";
import { useResendVerification, useSession, useSignOut } from "@tastik/client";
import { useAccountScreenProduct } from "../account/product.ts";

export function VerifyEmailScreen() {
  return (
    <SharedVerifyEmailScreen
      product={useAccountScreenProduct()}
      session={useSession()}
      resendVerification={useResendVerification()}
      signOut={useSignOut()}
    />
  );
}

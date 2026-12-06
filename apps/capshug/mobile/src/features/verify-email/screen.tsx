import { VerifyEmailScreen as SharedVerifyEmailScreen } from "@quintal/auth/mobile";
import { useResendVerification, useSession } from "@capshug/client";
import { useAccountScreenProduct } from "../account/product.ts";
import { useSignOutHere } from "../reminders/device.ts";

export function VerifyEmailScreen() {
  return (
    <SharedVerifyEmailScreen
      product={useAccountScreenProduct()}
      session={useSession()}
      resendVerification={useResendVerification()}
      signOut={useSignOutHere()}
    />
  );
}

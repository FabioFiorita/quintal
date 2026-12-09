import { VerifyEmailScreen as SharedVerifyEmailScreen } from "@quintal/auth/mobile";
import { useResendVerification, useSession } from "@capshug/client";
import { useAccountScreenProduct } from "../account/product.ts";
import type { ReactNode } from "react";
import { useSignOutHere } from "../reminders/device.ts";

export function VerifyEmailScreen({ progress }: { progress?: ReactNode }) {
  return (
    <SharedVerifyEmailScreen
      progress={progress}
      product={useAccountScreenProduct()}
      session={useSession()}
      resendVerification={useResendVerification()}
      signOut={useSignOutHere()}
    />
  );
}

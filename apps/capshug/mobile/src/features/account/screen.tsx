import { AccountScreen as SharedAccountScreen } from "@quintal/auth/mobile";
import {
  useConfirmTwoFactor,
  useDeleteAccount,
  useResendVerification,
  useSession,
  useSetUpTwoFactor,
  useSignOut,
  useSignOutEverywhere,
  useTurnOffTwoFactor,
} from "@capshug/client";
import { useAccountScreenProduct } from "./product.ts";

export function AccountScreen() {
  return (
    <SharedAccountScreen
      product={useAccountScreenProduct()}
      session={useSession().data}
      resendVerification={useResendVerification()}
      signOut={useSignOut()}
      signOutEverywhere={useSignOutEverywhere()}
      deleteAccount={useDeleteAccount()}
      setUpTwoFactor={useSetUpTwoFactor()}
      confirmTwoFactor={useConfirmTwoFactor()}
      turnOffTwoFactor={useTurnOffTwoFactor()}
    />
  );
}

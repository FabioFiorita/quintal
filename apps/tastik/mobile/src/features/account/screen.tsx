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
} from "@tastik/client";
import { Button } from "../../ui/index.ts";
import { ConnectedAssistants } from "../assistants/connected-assistants.tsx";
import { useManageSubscription } from "../paywall/manage-subscription.ts";
import { NameRow } from "../sharing/display-name.tsx";
import { useAccountScreenProduct } from "./product.ts";

export function AccountScreen() {
  const subscription = useManageSubscription();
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
      section={
        <>
          <NameRow />
          {subscription.open ? (
            <Button kind="secondary" label={subscription.label} onPress={subscription.open} />
          ) : null}
          <ConnectedAssistants />
        </>
      }
      deleteNotice={subscription.renewal}
      deleteAlternative={
        subscription.offerBeforeDeleting && subscription.open
          ? { label: subscription.label, onPress: subscription.open }
          : undefined
      }
    />
  );
}

import type { AppVersionGate } from "@quintal/api/client";
import { UpdateRequiredScreen as AccountUpdateRequired } from "@quintal/auth/mobile";
import { deleteChoices } from "@quintal/subscriptions/mobile";
import { useDeleteAccount, useSession } from "@capshug/client";
import { appStoreUrl } from "@capshug/i18n/site";
import { useAccountScreenProduct } from "../account/product.ts";
import { useManageSubscription } from "../paywall/manage-subscription.ts";
import { useSignOutHere } from "../reminders/device.ts";

export function UpdateRequiredScreen({ gate }: { gate?: AppVersionGate }) {
  return (
    <AccountUpdateRequired
      gate={gate}
      product={useAccountScreenProduct()}
      session={useSession().data}
      signOut={useSignOutHere()}
      deleteAccount={useDeleteAccount()}
      appStoreUrl={appStoreUrl}
      {...deleteChoices(useManageSubscription())}
    />
  );
}

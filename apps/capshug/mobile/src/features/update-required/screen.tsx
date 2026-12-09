import { useDeleteAccount, useSession } from "@capshug/client";
import { appStoreUrl } from "@capshug/i18n/site";
import { useUpdateRequired, type AppVersionGate } from "@quintal/api/client";
import { AccountExitActions, useAccountExit } from "@quintal/auth/mobile";
import { deleteChoices } from "@quintal/subscriptions/mobile";
import { UpdateRequired, useLanguage } from "../../ui/index.ts";
import { useManageSubscription } from "../paywall/manage-subscription.ts";
import { useAccountScreenProduct } from "../account/product.ts";
import { useSignOutHere } from "../reminders/device.ts";

export function UpdateRequiredScreen({ gate }: { gate?: AppVersionGate }) {
  const { t } = useLanguage();
  const product = useAccountScreenProduct();
  const session = useSession().data;
  const exit = useAccountExit({
    product,
    email: session?.account.email ?? "",
    signOut: useSignOutHere(),
    deleteAccount: useDeleteAccount(),
    ...deleteChoices(useManageSubscription()),
  });
  return (
    <UpdateRequired
      visible={useUpdateRequired(gate)}
      title={t("update.title")}
      detail={t("update.detail")}
      actionLabel={t("update.appStore")}
      appStoreUrl={appStoreUrl}
      cannotOpen={t("update.cannotOpen")}
      actions={session ? <AccountExitActions product={product} exit={exit} /> : null}
      replacement={exit.finalStep}
    />
  );
}

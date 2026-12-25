import { useUpdateRequired, type AppVersionGate } from "@quintal/api/client";
import { UpdateRequired } from "@quintal/ui/mobile";
import { AccountExitActions, useAccountExit, type AccountExitOptions } from "./account-exit.tsx";
import { useAccountLanguage } from "./language.ts";

export interface UpdateRequiredScreenProps extends AccountExitOptions {
  gate?: AppVersionGate | undefined;
  appStoreUrl: string;
}

export function UpdateRequiredScreen({ gate, appStoreUrl, ...account }: UpdateRequiredScreenProps) {
  const { t } = useAccountLanguage();
  const exit = useAccountExit(account);
  return (
    <UpdateRequired
      visible={useUpdateRequired(gate)}
      title={t("update.title")}
      detail={t("update.detail")}
      actionLabel={t("update.appStore")}
      appStoreUrl={appStoreUrl}
      cannotOpen={t("update.cannotOpen")}
      actions={account.session ? <AccountExitActions exit={exit} /> : null}
      replacement={exit.finalStep}
    />
  );
}

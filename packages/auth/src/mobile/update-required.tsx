import { useUpdateRequired, type AppVersionGate } from "@quintal/api/client";
import { UpdateRequired } from "@quintal/ui/mobile";
import { AccountExitActions, useAccountExit, type AccountExitOptions } from "./account-exit.tsx";
import { useAccountLanguage } from "./language.ts";
import type { PhoneStore } from "./store.types.ts";

export interface UpdateRequiredScreenProps extends AccountExitOptions {
  gate?: AppVersionGate | undefined;
  store: PhoneStore;
}

export function UpdateRequiredScreen({ gate, store, ...account }: UpdateRequiredScreenProps) {
  const { t } = useAccountLanguage();
  const exit = useAccountExit(account);
  return (
    <UpdateRequired
      visible={useUpdateRequired(gate)}
      title={t("update.title")}
      detail={t("update.detail")}
      actionLabel={t(store.open)}
      storeUrl={store.url}
      cannotOpen={t(store.cannotOpen)}
      actions={account.session ? <AccountExitActions exit={exit} /> : null}
    />
  );
}

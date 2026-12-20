import { useUpdateRequired, type AppVersionGate } from "@quintal/api/client";
import { UpdateRequired } from "@quintal/ui/mobile";
import { wordsFor } from "../client/screen-product.ts";
import type { Session } from "../contracts/schemas.ts";
import { AccountExitActions, useAccountExit, type AccountExitOptions } from "./account-exit.tsx";

export interface UpdateRequiredScreenProps extends Omit<AccountExitOptions, "email"> {
  gate?: AppVersionGate | undefined;
  session: Session | null | undefined;
  appStoreUrl: string;
}

export function UpdateRequiredScreen({
  gate,
  session,
  appStoreUrl,
  ...account
}: UpdateRequiredScreenProps) {
  const { product } = account;
  const t = wordsFor(product);
  const exit = useAccountExit({ ...account, email: session?.account.email ?? "" });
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

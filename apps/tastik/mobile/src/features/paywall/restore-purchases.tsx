import {
  purchasesUserId,
  useRefreshSubscription,
  useSession,
  type PurchasesUserId,
} from "@tastik/client";
import { useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { Button, Text, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

export function RestorePurchases({ children }: { children?: ReactNode }) {
  const { t } = useLanguage();
  const { analytics, purchases } = useIntegrations();
  const session = useSession().data;
  const check = useRefreshSubscription();
  const restore = useMutation({
    networkMode: "always",
    mutationFn: async (user: PurchasesUserId) => {
      if (!(await purchases.restore(user))) return false;
      analytics.record("purchases_restored", {});
      return (await check.mutateAsync(undefined)).active;
    },
  });
  const problem = restore.isError
    ? restore.error === check.error
      ? problemMessage(t, restore.error)
      : t("paywall.restoreFailed")
    : restore.data === false
      ? t("paywall.notYet")
      : undefined;
  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap gap-2">
        {children}
        <Button
          size="compact"
          kind="secondary"
          label={t("paywall.restore")}
          loading={restore.isPending}
          disabled={!session}
          onPress={() => {
            if (session) restore.mutate(purchasesUserId(session));
          }}
        />
      </View>
      {problem ? <Text variant="error">{problem}</Text> : null}
    </View>
  );
}

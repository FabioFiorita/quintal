import { useRestorePurchases } from "@quintal/subscriptions/mobile";
import { useRefreshSubscription, useSession } from "@tastik/client";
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
  const restore = useRestorePurchases({ session, purchases, analytics, check });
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
          onPress={() => restore.mutate()}
        />
      </View>
      {problem ? <Text variant="error">{problem}</Text> : null}
    </View>
  );
}

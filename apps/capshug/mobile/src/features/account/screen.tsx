import { AccountScreen as SharedAccountScreen } from "@quintal/auth/mobile";
import {
  useConfirmTwoFactor,
  useDeleteAccount,
  useMedicines,
  useResendVerification,
  useSession,
  useSetUpTwoFactor,
  useTurnOffTwoFactor,
} from "@capshug/client";
import { useRouter } from "expo-router";
import { Linking, View } from "react-native";
import { Button, Text, useLanguage } from "../../ui/index.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import { writeReviewUrl } from "../../store-listing.ts";
import { useManageSubscription } from "../paywall/manage-subscription.ts";
import { useSignOutEverywhereHere, useSignOutHere } from "../reminders/device.ts";
import { RemindersSection } from "../reminders/settings.tsx";
import { useAccountScreenProduct } from "./product.ts";

function ArchivedMedicinesRow() {
  const { t } = useLanguage();
  const router = useRouter();
  const archived = useMedicines().data?.filter(({ status }) => status === "archived").length ?? 0;
  return (
    <Button
      kind="secondary"
      label={
        archived > 0 ? t("archived.titleWithNumber", { number: archived }) : t("archived.title")
      }
      onPress={() => router.push("/archived-medicines")}
    />
  );
}

function RateRow() {
  const { t } = useLanguage();
  return (
    <Button
      kind="secondary"
      label={t("account.rate")}
      onPress={() => void Linking.openURL(writeReviewUrl)}
    />
  );
}

function SubscriptionRow({
  subscription,
}: {
  subscription: ReturnType<typeof useManageSubscription>;
}) {
  return (
    <View className="gap-3">
      {subscription.status ? <Text variant="quiet">{subscription.status}</Text> : null}
      {subscription.open ? (
        <Button kind="secondary" label={subscription.label} onPress={subscription.open} />
      ) : null}
    </View>
  );
}

export function AccountScreen() {
  const subscription = useManageSubscription();
  const { devTools } = useIntegrations();
  return (
    <SharedAccountScreen
      product={useAccountScreenProduct()}
      session={useSession().data}
      resendVerification={useResendVerification()}
      signOut={useSignOutHere()}
      signOutEverywhere={useSignOutEverywhereHere()}
      deleteAccount={useDeleteAccount()}
      setUpTwoFactor={useSetUpTwoFactor()}
      confirmTwoFactor={useConfirmTwoFactor()}
      turnOffTwoFactor={useTurnOffTwoFactor()}
      section={
        <>
          <SubscriptionRow subscription={subscription} />
          <ArchivedMedicinesRow />
          <RateRow />
          <RemindersSection />
        </>
      }
      footer={devTools ? <devTools.Section /> : null}
      deleteNotice={subscription.renewal}
      deleteAlternative={
        subscription.offerBeforeDeleting && subscription.open
          ? { label: subscription.label, onPress: subscription.open }
          : undefined
      }
    />
  );
}

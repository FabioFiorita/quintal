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
import { Linking, Share, View } from "react-native";
import { Button, Text, useLanguage } from "../../ui/index.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import { supportMailUrl } from "../../addresses.ts";
import { appStoreUrl, writeReviewUrl } from "../../store-listing.ts";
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

function HelpSection() {
  const { t } = useLanguage();
  return (
    <View className="gap-3">
      <Text variant="heading">{t("account.help")}</Text>
      <Button
        kind="secondary"
        label={t("account.contactSupport")}
        onPress={() => void Linking.openURL(supportMailUrl)}
      />
      <Button
        kind="secondary"
        label={t("account.rate")}
        onPress={() => void Linking.openURL(writeReviewUrl)}
      />
      <Button
        kind="secondary"
        label={t("account.share")}
        onPress={() =>
          void Share.share({ message: t("account.shareMessage", { url: appStoreUrl }) })
        }
      />
    </View>
  );
}

function PrivacySection() {
  const { t } = useLanguage();
  const router = useRouter();
  const { notifications } = useIntegrations();
  return (
    <View className="gap-3">
      <Text variant="heading">{t("account.privacy")}</Text>
      <Button kind="secondary" label={t("privacy.title")} onPress={() => router.push("/privacy")} />
      <Button kind="secondary" label={t("terms.title")} onPress={() => router.push("/terms")} />
      <Button
        kind="secondary"
        label={t("account.systemSettings")}
        onPress={() => void notifications.openSystemSettings()}
      />
    </View>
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
          <RemindersSection />
          <HelpSection />
          <PrivacySection />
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

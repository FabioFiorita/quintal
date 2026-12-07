import { AiFeaturesRows } from "@quintal/ai/mobile";
import { AccountScreen as SharedAccountScreen } from "@quintal/auth/mobile";
import { useDeleteAccount, useMedicines, useSession } from "@capshug/client";
import { useRouter } from "expo-router";
import { Linking, Share } from "react-native";
import { InfoRow, LinkRow, Rows, useLanguage } from "../../ui/index.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import { supportMailUrl } from "../../addresses.ts";
import { appStoreUrl } from "@capshug/i18n/site";
import { writeReviewUrl } from "../../store-listing.ts";
import { ImportSection } from "../import/screen.tsx";
import { useManageSubscription } from "../paywall/manage-subscription.ts";
import { useSignOutEverywhereHere, useSignOutHere } from "../reminders/device.ts";
import { RemindersSection } from "../reminders/settings.tsx";
import { useAccountScreenProduct } from "./product.ts";

function SubscriptionSection({
  subscription,
}: {
  subscription: ReturnType<typeof useManageSubscription>;
}) {
  const { t } = useLanguage();
  if (subscription.open) {
    return (
      <Rows title={t("account.subscription")}>
        <LinkRow
          label={subscription.label}
          detail={subscription.status}
          onPress={subscription.open}
        />
      </Rows>
    );
  }
  if (!subscription.status) return null;
  return (
    <Rows title={t("account.subscription")}>
      <InfoRow label={subscription.status} />
    </Rows>
  );
}

function ArchivedMedicinesSection() {
  const { t } = useLanguage();
  const router = useRouter();
  const archived = useMedicines().data?.filter(({ status }) => status === "archived").length ?? 0;
  return (
    <Rows>
      <LinkRow
        label={t("archived.title")}
        value={archived > 0 ? String(archived) : undefined}
        onPress={() => router.navigate("/account/archived")}
      />
    </Rows>
  );
}

function HelpSections() {
  const { t } = useLanguage();
  const router = useRouter();
  const { notifications } = useIntegrations();
  return (
    <>
      <Rows title={t("account.help")}>
        <LinkRow
          label={t("account.contactSupport")}
          onPress={() => void Linking.openURL(supportMailUrl)}
        />
        <LinkRow label={t("account.rate")} onPress={() => void Linking.openURL(writeReviewUrl)} />
        <LinkRow
          label={t("account.share")}
          onPress={() =>
            void Share.share({ message: t("account.shareMessage", { url: appStoreUrl }) })
          }
        />
      </Rows>
      <Rows title={t("account.privacy")}>
        <LinkRow label={t("privacy.title")} onPress={() => router.navigate("/account/privacy")} />
        <LinkRow label={t("terms.title")} onPress={() => router.navigate("/account/terms")} />
        <LinkRow
          label={t("account.systemSettings")}
          onPress={() => void notifications.openSystemSettings()}
        />
      </Rows>
    </>
  );
}

export function AccountScreen() {
  const subscription = useManageSubscription();
  const { devTools, importDevTools, aiChoice } = useIntegrations();
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <SharedAccountScreen
      product={useAccountScreenProduct()}
      session={useSession().data}
      signOut={useSignOutHere()}
      signOutEverywhere={useSignOutEverywhereHere()}
      deleteAccount={useDeleteAccount()}
      openTwoStep={() => router.navigate("/account/two-step")}
      settings={
        <>
          <SubscriptionSection subscription={subscription} />
          <ImportSection />
          <RemindersSection />
          <AiFeaturesRows choice={aiChoice} label={t("account.aiFeatures")} />
          <ArchivedMedicinesSection />
        </>
      }
      help={<HelpSections />}
      footer={
        <>
          {devTools ? <devTools.Section /> : null}
          {importDevTools ? <importDevTools.Section /> : null}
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

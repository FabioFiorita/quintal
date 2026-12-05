import { AccountScreen as SharedAccountScreen } from "@quintal/auth/mobile";
import {
  useConfirmTwoFactor,
  useDeleteAccount,
  useResendVerification,
  useSession,
  useSetUpTwoFactor,
  useSignOut,
  useSignOutEverywhere,
  useTurnOffTwoFactor,
} from "@tastik/client";
import { siteOrigin, sitePath, type SitePage } from "@tastik/i18n/site";
import { Linking, View } from "react-native";
import { Button, Text, useLanguage } from "../../ui/index.ts";
import { writeReviewUrl } from "../../store-listing.ts";
import { ConnectedAssistants } from "../assistants/connected-assistants.tsx";
import { useIntegrations } from "../../integrations/provider.ts";
import { useManageSubscription } from "../paywall/manage-subscription.ts";
import { NameRow } from "../sharing/display-name.tsx";
import { useAccountScreenProduct } from "./product.ts";

function useOpenSitePage() {
  const { locale } = useLanguage();
  return (page: SitePage) => void Linking.openURL(new URL(sitePath(locale, page), siteOrigin).href);
}

function HelpSection() {
  const { t } = useLanguage();
  const openSitePage = useOpenSitePage();
  return (
    <View className="gap-3">
      <Text variant="heading">{t("account.help")}</Text>
      <Button
        kind="secondary"
        label={t("account.rate")}
        onPress={() => void Linking.openURL(writeReviewUrl)}
      />
      <Button kind="secondary" label={t("nav.support")} onPress={() => openSitePage("support")} />
    </View>
  );
}

function PoliciesSection() {
  const { t } = useLanguage();
  const openSitePage = useOpenSitePage();
  return (
    <View className="gap-3">
      <Text variant="heading">{t("account.policies")}</Text>
      <Button kind="secondary" label={t("nav.privacy")} onPress={() => openSitePage("privacy")} />
      <Button kind="secondary" label={t("nav.terms")} onPress={() => openSitePage("terms")} />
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
      signOut={useSignOut()}
      signOutEverywhere={useSignOutEverywhere()}
      deleteAccount={useDeleteAccount()}
      setUpTwoFactor={useSetUpTwoFactor()}
      confirmTwoFactor={useConfirmTwoFactor()}
      turnOffTwoFactor={useTurnOffTwoFactor()}
      section={
        <>
          <NameRow />
          {subscription.open ? (
            <Button kind="secondary" label={subscription.label} onPress={subscription.open} />
          ) : null}
          <ConnectedAssistants />
          <HelpSection />
          <PoliciesSection />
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

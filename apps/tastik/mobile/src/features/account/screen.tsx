import { AiFeaturesRows } from "@quintal/ai/mobile";
import { AccountScreen as SharedAccountScreen } from "@quintal/auth/mobile";
import { useDeleteAccount, useSession, useSignOut, useSignOutEverywhere } from "@tastik/client";
import { siteOrigin, sitePath, type SitePage } from "@tastik/i18n/site";
import { useRouter } from "expo-router";
import { Linking } from "react-native";
import { InfoRow, LinkRow, Rows, useLanguage } from "../../ui/index.ts";
import { writeReviewUrl } from "../../store-listing.ts";
import { ConnectedAssistants } from "../assistants/connected-assistants.tsx";
import { useIntegrations } from "../../integrations/provider.ts";
import { useManageSubscription } from "../paywall/manage-subscription.ts";
import { ImportSection } from "../import/screen.tsx";
import { NameRow } from "../sharing/display-name.tsx";
import { useAccountScreenProduct } from "./product.ts";

function useOpenSitePage() {
  const { locale } = useLanguage();
  return (page: SitePage) => void Linking.openURL(new URL(sitePath(locale, page), siteOrigin).href);
}

function SubscriptionSection({
  subscription,
}: {
  subscription: ReturnType<typeof useManageSubscription>;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  if (subscription.active === undefined) return null;
  let row;
  if (!subscription.active) {
    row = (
      <LinkRow
        label={t("paywall.subscribe")}
        detail={subscription.status}
        onPress={() => router.navigate("/subscribe")}
      />
    );
  } else if (subscription.open) {
    row = (
      <LinkRow
        label={subscription.label}
        detail={subscription.status}
        onPress={subscription.open}
      />
    );
  } else if (subscription.status) {
    row = <InfoRow label={subscription.status} />;
  } else {
    return null;
  }
  return <Rows title={t("account.subscription")}>{row}</Rows>;
}

function HelpSections() {
  const { t } = useLanguage();
  const openSitePage = useOpenSitePage();
  return (
    <>
      <Rows title={t("account.help")}>
        <LinkRow label={t("account.rate")} onPress={() => void Linking.openURL(writeReviewUrl)} />
        <LinkRow label={t("nav.support")} onPress={() => openSitePage("support")} />
      </Rows>
      <Rows title={t("account.policies")}>
        <LinkRow label={t("nav.privacy")} onPress={() => openSitePage("privacy")} />
        <LinkRow label={t("nav.terms")} onPress={() => openSitePage("terms")} />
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
      signOut={useSignOut()}
      signOutEverywhere={useSignOutEverywhere()}
      deleteAccount={useDeleteAccount()}
      openTwoStep={() => router.navigate("/account/two-step")}
      profile={<NameRow />}
      settings={
        <>
          <SubscriptionSection subscription={subscription} />
          <ImportSection />
          <ConnectedAssistants />
          <AiFeaturesRows choice={aiChoice} label={t("account.aiFeatures")} />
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

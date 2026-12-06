import { AccountScreen as SharedAccountScreen } from "@quintal/auth/mobile";
import {
  useConfirmTwoFactor,
  useDeleteAccount,
  useSession,
  useSetUpTwoFactor,
  useSignOut,
  useSignOutEverywhere,
  useTurnOffTwoFactor,
} from "@tastik/client";
import { siteOrigin, sitePath, type SitePage } from "@tastik/i18n/site";
import { Linking } from "react-native";
import { LinkRow, Rows, useLanguage } from "../../ui/index.ts";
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
  const { t } = useLanguage();
  const subscription = useManageSubscription();
  const { devTools } = useIntegrations();
  return (
    <SharedAccountScreen
      product={useAccountScreenProduct()}
      session={useSession().data}
      signOut={useSignOut()}
      signOutEverywhere={useSignOutEverywhere()}
      deleteAccount={useDeleteAccount()}
      setUpTwoFactor={useSetUpTwoFactor()}
      confirmTwoFactor={useConfirmTwoFactor()}
      turnOffTwoFactor={useTurnOffTwoFactor()}
      profile={<NameRow />}
      settings={
        <>
          {subscription.open ? (
            <Rows title={t("account.subscription")}>
              <LinkRow label={subscription.label} onPress={subscription.open} />
            </Rows>
          ) : null}
          <ConnectedAssistants />
        </>
      }
      help={<HelpSections />}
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

import { AiFeaturesRows } from "@quintal/ai/mobile";
import { AccountScreen as SharedAccountScreen } from "@quintal/auth/mobile";
import { SubscriptionSection } from "@quintal/subscriptions/mobile";
import {
  useAddSignInMethod,
  useDeleteAccount,
  useRequestPasswordReset,
  useSession,
  useSignInMethods,
  useSignOut,
  useSignOutEverywhere,
} from "@tastik/client";
import { siteOrigin, sitePath, supportEmail, supportMail, type SitePage } from "@tastik/i18n/site";
import { useRouter } from "expo-router";
import { Alert, Linking } from "react-native";
import { LinkRow, Rows, useLanguage } from "../../ui/index.ts";
import { writeReviewUrl } from "../../store-listing.ts";
import { ConnectedAssistants } from "../assistants/connected-assistants.tsx";
import { useIntegrations } from "../../integrations/provider.ts";
import { useManageSubscription } from "../paywall/manage-subscription.ts";
import { ImportSection } from "../import/screen.tsx";
import { NameRow } from "../sharing/display-name.tsx";
import { useDeleteChoices } from "./delete-choices.ts";
import { useAccountScreenProduct } from "./product.ts";

function useOpenSitePage() {
  const { locale } = useLanguage();
  return (page: SitePage) => void Linking.openURL(new URL(sitePath(locale, page), siteOrigin).href);
}

function useWriteToSupport() {
  const { t } = useLanguage();
  return () =>
    void Linking.openURL(supportMail).catch(() =>
      Alert.alert(t("account.noMailApp", { email: supportEmail })),
    );
}

function HelpSections() {
  const { t } = useLanguage();
  const openSitePage = useOpenSitePage();
  const writeToSupport = useWriteToSupport();
  return (
    <>
      <Rows title={t("account.help")}>
        <LinkRow label={t("account.rate")} onPress={() => void Linking.openURL(writeReviewUrl)} />
        <LinkRow label={t("nav.support")} onPress={writeToSupport} />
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
  const { devTools, importDevTools, aiChoice, nativeSignIn } = useIntegrations();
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
      signInMethods={{
        methods: useSignInMethods().data,
        nativeSignIn,
        add: useAddSignInMethod(),
        addPassword: useRequestPasswordReset(),
      }}
      profile={<NameRow />}
      settings={
        <>
          <SubscriptionSection
            subscription={subscription}
            onSubscribe={() => router.navigate("/subscribe")}
          />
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
      {...useDeleteChoices()}
    />
  );
}

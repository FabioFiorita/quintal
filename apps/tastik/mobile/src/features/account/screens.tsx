import { accountScreens } from "@quintal/auth/mobile";
import { deleteChoices } from "@quintal/subscriptions/mobile";
import { tastik } from "@tastik/client";
import { appStoreUrl, siteOrigin, sitePath, supportEmail, type SitePage } from "@tastik/i18n/site";
import { Linking } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import { useManageSubscription } from "../paywall/manage-subscription.ts";

export const {
  CreateAccountForm,
  DevicesScreen,
  ForgotPasswordScreen,
  HelpScreen,
  NameForm,
  NameScreen,
  PasswordScreen,
  SecurityScreen,
  SettingsScreen,
  SignInScreen,
  TwoStepCodeScreen,
  TwoStepScreen,
  UpdateRequiredScreen,
  VerifyEmailScreen,
} = accountScreens({
  account: tastik,
  appStoreUrl,
  supportEmail,
  useDeleteChoices: () => deleteChoices(useManageSubscription()),
  useAccountApp: () => {
    const { t, locale } = useLanguage();
    const { analytics, nativeSignIn } = useIntegrations();
    const openSitePage = (page: SitePage) =>
      void Linking.openURL(new URL(sitePath(locale, page), siteOrigin).href);
    return {
      nativeSignIn,
      onSignedIn: () => analytics.signedIn(),
      nameDetail: t("displayName.detail"),
      privacy: () => openSitePage("privacy"),
      terms: () => openSitePage("terms"),
    };
  },
});

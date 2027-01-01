import { accountScreens } from "@quintal/auth/mobile";
import { useEntry } from "@quintal/phone";
import { tastik } from "@tastik/client";
import { appStoreUrl, siteOrigin, sitePath, supportEmail, type SitePage } from "@tastik/i18n/site";
import { Linking } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import { useDeleteChoices } from "../paywall/screens.ts";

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
  useDeleteChoices,
  useAccountReady: () => useEntry().ready,
  useAccountApp: () => {
    const { t, locale } = useLanguage();
    const { analytics, nativeSignIn } = useIntegrations();
    const openSitePage = (page: SitePage) =>
      void Linking.openURL(new URL(sitePath(locale, page), siteOrigin).href);
    return {
      nativeSignIn,
      onSignedIn: () => analytics.record("signed_in", {}),
      onSignInFailed: (failure) => analytics.record("sign_in_failed", failure),
      nameDetail: t("displayName.detail"),
      privacy: () => openSitePage("privacy"),
      terms: () => openSitePage("terms"),
    };
  },
});

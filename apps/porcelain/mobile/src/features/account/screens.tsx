import { porcelain } from "@porcelain/client";
import { appStoreUrl, onSite, playStoreUrl, supportEmail } from "@porcelain/i18n/site";
import { accountScreens } from "@quintal/auth/mobile";
import { useAppEntry } from "@quintal/phone/app";
import { Linking } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";

export const {
  CreateAccountForm,
  DevicesScreen,
  ForgotPasswordScreen,
  HelpScreen,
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
  account: porcelain,
  appStoreUrl,
  playStoreUrl,
  supportEmail,
  useAccountReady: () => useAppEntry().ready,
  useDeleteChoices: () => ({}),
  useAccountApp: () => {
    const { locale } = useLanguage();
    const { analytics, nativeSignIn } = useIntegrations();
    return {
      nativeSignIn,
      onSignedIn: () => analytics.record("signed_in", {}),
      onSignInFailed: (failure) => analytics.record("sign_in_failed", failure),
      privacy: () => void Linking.openURL(onSite(locale, "privacy")),
      terms: () => void Linking.openURL(onSite(locale, "terms")),
    };
  },
});

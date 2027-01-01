import { porcelain } from "@porcelain/client";
import { appStoreUrl, supportEmail } from "@porcelain/i18n/site";
import { accountScreens } from "@quintal/auth/mobile";
import { useAppEntry } from "@quintal/phone/app";
import { useIntegrations } from "../../integrations/provider.ts";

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
  supportEmail,
  useAccountReady: () => useAppEntry().ready,
  useDeleteChoices: () => ({}),
  useAccountApp: () => {
    const { analytics, nativeSignIn } = useIntegrations();
    return {
      nativeSignIn,
      onSignedIn: () => analytics.record("signed_in", {}),
      onSignInFailed: (failure) => analytics.record("sign_in_failed", failure),
    };
  },
});

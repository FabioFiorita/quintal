import { porcelain } from "@porcelain/client";
import { appStoreUrl, supportEmail } from "@porcelain/i18n/site";
import { accountScreens } from "@quintal/auth/mobile";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { useIntegrations } from "../../integrations/provider.ts";

const onlyEmail: NativeSignIn = { providers: [], credential: async () => null };

export const {
  CreateAccountForm,
  DevicesScreen,
  ForgotPasswordScreen,
  HelpScreen,
  NameScreen,
  PasswordScreen,
  SecurityScreen,
  SettingsScreen,
  TwoStepCodeScreen,
  TwoStepScreen,
  UpdateRequiredScreen,
  VerifyEmailScreen,
} = accountScreens({
  account: porcelain,
  appStoreUrl,
  supportEmail,
  useAccountReady: () => true,
  useDeleteChoices: () => ({}),
  useAccountApp: () => {
    const { analytics } = useIntegrations();
    return { nativeSignIn: onlyEmail, onSignedIn: () => analytics.record("signed_in", {}) };
  },
});

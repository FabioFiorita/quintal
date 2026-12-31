import { porcelain } from "@porcelain/client";
import { offersSocialSignIn } from "@porcelain/contracts";
import { appStoreUrl, supportEmail } from "@porcelain/i18n/site";
import { accountScreens } from "@quintal/auth/mobile";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { useAppEntry } from "@quintal/phone/app";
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
      nativeSignIn: offersSocialSignIn ? nativeSignIn : onlyEmail,
      onSignedIn: () => analytics.record("signed_in", {}),
    };
  },
});

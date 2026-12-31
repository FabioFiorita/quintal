import { account } from "@porcelain/client";
import { supportEmail } from "@porcelain/i18n/site";
import { accountScreens } from "@quintal/auth/mobile";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";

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
  VerifyEmailScreen,
} = accountScreens({
  account,
  supportEmail,
  useAccountReady: () => true,
  useDeleteChoices: () => ({}),
  useAccountApp: () => ({ nativeSignIn: onlyEmail, onSignedIn: () => {} }),
});

import { capshug, doseChange } from "@capshug/client";
import { appStoreUrl, supportEmail } from "@capshug/i18n/site";
import { accountScreens } from "@quintal/auth/mobile";
import { deleteChoices } from "@quintal/subscriptions/mobile";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { TextLink, useLanguage } from "../../ui/index.ts";
import { useManageSubscription } from "../paywall/manage-subscription.ts";
import { useSignOutHere } from "../reminders/device.ts";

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
  account: capshug,
  appStoreUrl,
  supportEmail,
  useSignOut: useSignOutHere,
  useDeleteChoices: () => deleteChoices(useManageSubscription()),
  useAccountApp: () => {
    const { t } = useLanguage();
    const router = useRouter();
    const queries = useQueryClient();
    const { analytics, nativeSignIn, notifications } = useIntegrations();
    return {
      nativeSignIn,
      onSignedIn: () => analytics.signedIn(),
      signOutDetail: () =>
        queries.isMutating({ mutationKey: doseChange.mutationKey }) > 0
          ? t("signOut.unsynced")
          : t("signOut.detail"),
      agreement: {
        label: t("signUp.agreement"),
        problem: t("signUp.agreementProblem"),
        policy: <TextLink label={t("privacy.title")} href="/privacy" />,
      },
      privacy: () => router.navigate("/account/privacy"),
      terms: () => router.navigate("/account/terms"),
      systemSettings: () => void notifications.openSystemSettings(),
    };
  },
});

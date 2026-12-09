import { settingsViews, type SettingsApp } from "@quintal/auth/mobile";
import { deleteChoices } from "@quintal/subscriptions/mobile";
import {
  useAddSignInMethod,
  useChangeName,
  useChangePassword,
  useConfirmTwoFactor,
  useDeleteAccount,
  useRequestPasswordReset,
  useSession,
  useSetUpTwoFactor,
  useSignInMethods,
  useSignOutDevice,
  useSignOutOtherDevices,
  useSignedInDevices,
  useTurnOffTwoFactor,
} from "@capshug/client";
import { appStoreUrl } from "@capshug/i18n/site";
import { useRouter } from "expo-router";
import { Linking, Share } from "react-native";
import { supportMailUrl } from "../../addresses.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import { writeReviewUrl } from "../../store-listing.ts";
import { useLanguage } from "../../ui/index.ts";
import { useAccountScreenProduct } from "../account/product.ts";
import { useManageSubscription } from "../paywall/manage-subscription.ts";
import { useSignOutHere } from "../reminders/device.ts";

export function useSettingsApp(): SettingsApp {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const { nativeSignIn, notifications } = useIntegrations();
  return {
    product: useAccountScreenProduct(),
    locale,
    session: useSession().data,
    signInMethods: {
      methods: useSignInMethods().data,
      nativeSignIn,
      add: useAddSignInMethod(),
      addPassword: useRequestPasswordReset(),
    },
    changeName: useChangeName(),
    changePassword: useChangePassword(),
    twoStep: {
      setUpTwoFactor: useSetUpTwoFactor(),
      confirmTwoFactor: useConfirmTwoFactor(),
      turnOffTwoFactor: useTurnOffTwoFactor(),
    },
    signOut: useSignOutHere(),
    devices: {
      list: useSignedInDevices(),
      signOutOne: useSignOutDevice(),
      signOutOthers: useSignOutOtherDevices(),
    },
    deleteAccount: useDeleteAccount(),
    ...deleteChoices(useManageSubscription()),
    help: {
      support: () => void Linking.openURL(supportMailUrl),
      rate: () => void Linking.openURL(writeReviewUrl),
      share: () => void Share.share({ message: t("help.shareMessage", { url: appStoreUrl }) }),
      privacy: () => router.navigate("/account/privacy"),
      terms: () => router.navigate("/account/terms"),
      systemSettings: () => void notifications.openSystemSettings(),
    },
  };
}

export const views = settingsViews(useSettingsApp);

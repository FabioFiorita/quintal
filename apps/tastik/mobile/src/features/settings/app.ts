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
  useSignOut,
  useTurnOffTwoFactor,
} from "@tastik/client";
import {
  appStoreUrl,
  siteOrigin,
  sitePath,
  supportEmail,
  supportMail,
  type SitePage,
} from "@tastik/i18n/site";
import { Alert, Linking, Share } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { writeReviewUrl } from "../../store-listing.ts";
import { useLanguage } from "../../ui/index.ts";
import { useAccountScreenProduct } from "../account/product.ts";
import { useManageSubscription } from "../paywall/manage-subscription.ts";

export function useSettingsApp(): SettingsApp {
  const { t, locale } = useLanguage();
  const { nativeSignIn } = useIntegrations();
  const openSitePage = (page: SitePage) =>
    void Linking.openURL(new URL(sitePath(locale, page), siteOrigin).href);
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
    signOut: useSignOut(),
    devices: {
      list: useSignedInDevices(),
      signOutOne: useSignOutDevice(),
      signOutOthers: useSignOutOtherDevices(),
    },
    deleteAccount: useDeleteAccount(),
    ...deleteChoices(useManageSubscription()),
    nameDetail: t("displayName.detail"),
    help: {
      support: () =>
        void Linking.openURL(supportMail).catch(() =>
          Alert.alert(t("account.noMailApp", { email: supportEmail })),
        ),
      rate: () => void Linking.openURL(writeReviewUrl),
      share: () => void Share.share({ message: t("help.shareMessage", { url: appStoreUrl }) }),
      privacy: () => openSitePage("privacy"),
      terms: () => openSitePage("terms"),
    },
  };
}

export const views = settingsViews(useSettingsApp);

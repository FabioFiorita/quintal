import type { AiWords } from "@quintal/ai/wording";
import type { AccountWords } from "@quintal/auth/wording";
import type { TranslateWords } from "@quintal/i18n";
import { locales, type Locale } from "@quintal/i18n/locales";
import { hapticEvents } from "@quintal/integrations/haptics";
import { errorContextSchema } from "@quintal/integrations/mobile/error-context";
import type { SubscriptionWords } from "@quintal/subscriptions/wording";
import type { ScreenWords } from "@quintal/ui/wording";
import type { PhoneEventSchemas } from "./events.ts";

type SharedWords = AccountWords &
  AiWords &
  SubscriptionWords &
  ScreenWords & { "help.systemSettings": string };

const sharedScreens = (t: TranslateWords<SharedWords>) => ({
  updateRequired: { title: t("update.title"), update: t("update.appStore") },
  signIn: {
    title: t("signIn.title"),
    submit: t("signIn.submit"),
    forgot: t("signIn.forgot"),
    signUp: t("signUp.submit"),
  },
  verifyEmail: {
    title: t("verifyEmail.title"),
    confirmed: t("verifyEmail.check"),
    resend: t("verifyEmail.resend"),
    useOther: t("verifyEmail.useOther"),
  },
  account: {
    title: t("settings.title"),
    yourName: t("displayName.title"),
    manageSubscription: t("subscription.manage"),
    preferences: t("settings.preferences"),
    aiFeatures: t("account.aiFeatures"),
    signInSecurity: t("settings.signInSecurity"),
    help: t("settings.help"),
    signOut: t("account.signOut"),
  },
  security: {
    title: t("settings.signInSecurity"),
    changePassword: t("changePassword.title"),
    devices: t("devices.title"),
    twoStep: t("twoStep.turnOn"),
    deleteAccount: t("deleteAccount.action"),
  },
  devices: {
    title: t("devices.title"),
    thisDevice: t("devices.thisDevice"),
    signOutOthers: t("devices.signOutOthers"),
  },
  password: {
    title: t("changePassword.title"),
    current: t("changePassword.current"),
    new: t("changePassword.new"),
  },
  help: {
    title: t("settings.help"),
    contactSupport: t("help.support"),
    rate: t("help.rate"),
    share: t("help.share"),
    privacyPolicy: t("help.privacy"),
    terms: t("help.terms"),
    systemSettings: t("help.systemSettings"),
  },
  aiNotice: {
    title: t("aiConsent.title"),
    notNow: t("aiConsent.notNow"),
    allow: t("aiConsent.allow"),
    privacyPolicy: t("aiConsent.privacy"),
  },
  error: { title: t("app.unexpectedError"), retry: t("app.retry") },
});

export function phoneFeatures<Translate extends TranslateWords<SharedWords>>({
  eventSchemas,
  translator,
  screens,
}: {
  eventSchemas: PhoneEventSchemas;
  translator: (locale: Locale) => Translate;
  screens: (t: Translate, locale: Locale) => object;
}) {
  return {
    screens: eventSchemas.screen_viewed.shape.screen.options,
    languages: Object.fromEntries(
      locales.map((locale) => {
        const t = translator(locale);
        return [locale, { ...sharedScreens(t), ...screens(t, locale) }];
      }),
    ),
    analytics: Object.fromEntries(
      Object.entries(eventSchemas).map(([event, schema]) => [event, Object.keys(schema.shape)]),
    ),
    errorReports: Object.keys(errorContextSchema.shape),
    haptics: hapticEvents,
  };
}

import { translator } from "@tastik/i18n";
import { locales } from "@quintal/i18n/locales";
import { eventSchemas } from "./src/integrations/analytics/events.ts";
import { errorContextSchema } from "@quintal/integrations/mobile/error-context";
import { hapticEvents } from "@quintal/integrations/haptics";

export function features() {
  return {
    screens: eventSchemas.screen_viewed.shape.screen.options,
    languages: Object.fromEntries(
      locales.map((locale) => {
        const t = translator(locale);
        return [
          locale,
          {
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
            updateRequired: { title: t("update.title"), update: t("update.appStore") },
            lists: { title: t("lists.title"), empty: t("lists.empty") },
            account: {
              title: t("settings.title"),
              signInSecurity: t("settings.signInSecurity"),
              yourName: t("displayName.title"),
              changePassword: t("changePassword.title"),
              devices: t("devices.title"),
              signOutOtherDevices: t("devices.signOutOthers"),
              deleteAccount: t("deleteAccount.action"),
              preferences: t("settings.preferences"),
              aiFeatures: t("account.aiFeatures"),
              assistants: t("account.assistants"),
            },
            aiConsent: {
              title: t("aiConsent.title"),
              privacyPolicy: t("aiConsent.privacy"),
              notNow: t("aiConsent.notNow"),
              allow: t("aiConsent.allow"),
            },
            help: {
              title: t("settings.help"),
              support: t("help.support"),
              rate: t("help.rate"),
              share: t("help.share"),
              privacy: t("help.privacy"),
              terms: t("help.terms"),
            },
            connectedAssistants: {
              title: t("assistants.title"),
              empty: t("assistants.empty"),
              disconnect: t("assistants.disconnect"),
            },
            onboarding: {
              promise: t("onboarding.promise.title"),
              continue: t("onboarding.continue"),
            },
            paywall: { title: t("paywall.title"), restore: t("paywall.restore") },
            error: { title: t("app.unexpectedError"), retry: t("app.retry") },
          },
        ];
      }),
    ),
    analytics: Object.fromEntries(
      Object.entries(eventSchemas).map(([event, schema]) => [event, Object.keys(schema.shape)]),
    ),
    errorReports: Object.keys(errorContextSchema.shape),
    haptics: hapticEvents,
  };
}

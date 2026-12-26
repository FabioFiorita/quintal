import { startingPointMap } from "@quintal/api/client/local";
import { webStartingPoints } from "@tastik/client/starting-points";
import { translator, type TranslationKey } from "@tastik/i18n";
import { locales } from "@quintal/i18n/locales";
import { eventSchemas } from "./src/integrations/analytics/events.ts";
import { errorContextSchema } from "./src/integrations/error-reporting/reports.ts";
import { screens } from "./src/screens.ts";

const pages = {
  sign_in: { path: "/app/sign-in", heading: "signIn.title" },
  forgot_password: { path: "/app/forgot-password", heading: "forgot.title" },
  reset_password: { path: "/app/reset-password?token=<token>", heading: "reset.title" },
  verify_email: { path: "/app/verify-email", heading: "verifyEmail.title" },
  onboarding: { path: "/app/welcome", heading: "onboarding.promise.title" },
  paywall: { path: "/app/subscribe", heading: "paywall.title" },
  lists: { path: "/app/", heading: "lists.title" },
  list: { path: "/app/lists/<id>", heading: "lists.title" },
  account: { path: "/app/account", heading: "account.title" },
  connect: { path: "/app/connect?<oauth request>", heading: "connect.title" },
  not_found: { path: "/app/nowhere", heading: "app.notFound" },
} as const satisfies Record<(typeof screens)[number], { path: string; heading: TranslationKey }>;

export function features() {
  return {
    startingPoints: startingPointMap(webStartingPoints),
    screens: Object.fromEntries(
      screens.map((screen) => [
        screen,
        {
          path: pages[screen].path,
          headings: Object.fromEntries(
            locales.map((locale) => [locale, translator(locale)(pages[screen].heading)]),
          ),
        },
      ]),
    ),
    languages: [...locales],
    analytics: Object.fromEntries(
      Object.entries(eventSchemas).map(([event, schema]) => [event, Object.keys(schema.shape)]),
    ),
    errorReports: Object.fromEntries(
      Object.entries(errorContextSchema.shape).map(([field, schema]) => [field, schema.options]),
    ),
  };
}

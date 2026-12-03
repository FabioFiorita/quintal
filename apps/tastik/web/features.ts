import { locales, translator } from "@tastik/i18n";
import { eventSchemas } from "./src/integrations/analytics/events.ts";
import { errorContextSchema } from "./src/integrations/error-reporting/reports.ts";
import { screens } from "./src/screens.ts";

const paths: Record<(typeof screens)[number], string> = {
  sign_in: "/app/sign-in",
  paywall: "/app/subscribe",
  lists: "/app/",
  list: "/app/lists/<id>",
  account: "/app/account",
  not_found: "/app/nowhere",
};

export function features() {
  return {
    screens: Object.fromEntries(
      screens.map((screen) => [
        screen,
        {
          path: paths[screen],
          headings: Object.fromEntries(
            locales.map((locale) => {
              const t = translator(locale);
              return [
                locale,
                screen === "sign_in"
                  ? t("signIn.title")
                  : screen === "paywall"
                    ? t("paywall.title")
                    : screen === "lists"
                      ? t("lists.title")
                      : screen === "list"
                        ? t("list.back")
                        : screen === "account"
                          ? t("account.title")
                          : t("app.notFound"),
              ];
            }),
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

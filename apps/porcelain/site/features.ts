import { translator } from "@porcelain/i18n";
import { sitePages, sitePath } from "@porcelain/i18n/site";
import { locales } from "@quintal/i18n/locales";
import { markdownPath } from "@quintal/landing/pages";
import { landing } from "./src/features/home/landing.ts";

export function features() {
  return {
    languages: Object.fromEntries(
      locales.map((locale) => {
        const t = translator(locale);
        const { run, code } = landing(locale);
        return [
          locale,
          {
            pages: sitePages.map((page) => sitePath(locale, page)),
            markdown: markdownPath(locale),
            explainer: `/explainer/explainer/${locale}`,
            headline: t("hero.title"),
            review: { check: t("claim.check"), reject: t("claim.reject") },
            callsToAction: { [run.label]: run.href, [code.label]: code.href },
          },
        ];
      }),
    ),
    forAssistants: ["/llms.txt", ...locales.map(markdownPath)],
  };
}

import { translator, type Locale } from "@porcelain/i18n";
import { sitePath } from "@porcelain/i18n/site";
import { howItGoes } from "@porcelain/web/try-review";
import { homeMarkdown } from "@quintal/landing/pages";
import { landing } from "../home/landing.ts";

export function homePage(locale: Locale, origin: URL): string {
  const t = translator(locale);
  const { download, elsewhere, note, questions } = landing(locale);
  return homeMarkdown({
    origin,
    locale,
    translate: t,
    actions: [download, ...elsewhere],
    note,
    sections: [
      { title: t("steps.title"), lines: [t("steps.lead")] },
      {
        title: t("onboarding.howItGoes.title"),
        lines: [
          t("howItGoes.lead"),
          "",
          ...howItGoes(t, {}).map(({ title, body }, index) => `${index + 1}. ${title}. ${body}`),
        ],
      },
      { title: t("yourCode.title"), lines: [t("yourCode.lead")] },
    ],
    questions,
    links: [{ label: t("nav.home"), path: sitePath(locale, "home") }],
  });
}

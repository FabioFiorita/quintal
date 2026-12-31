import { homeMarkdown } from "@quintal/landing/pages";
import { translator, type Locale } from "@capshug/i18n";
import { sitePath } from "@capshug/i18n/site";
import { landing } from "../home/landing.ts";
import { onAppStore } from "../../site.ts";
import { scheduleChoices } from "../try-a-schedule/schedule.ts";

export function homePage(locale: Locale, origin: URL, released = onAppStore): string {
  const t = translator(locale);
  const { download, elsewhere, note, plans, questions } = landing(locale, released);
  return homeMarkdown({
    origin,
    locale,
    translate: t,
    actions: [download, ...elsewhere],
    note,
    sections: [
      {
        title: t("schedule.kind"),
        lines: scheduleChoices.map(
          (choice) => `- ${t(`try.${choice}`)}: ${t(`try.${choice}.note`)}`,
        ),
      },
      { title: t("remind.title"), lines: [t("remind.lead")] },
      { title: t("catalog.title"), lines: [t("catalog.lead")] },
      { title: t("packs.title"), lines: [t("packs.lead")] },
    ],
    plans,
    planNotes: [plans.cancel, plans.where],
    questions,
    links: [
      { label: t("nav.home"), path: sitePath(locale, "home") },
      { label: t("nav.privacy"), path: sitePath(locale, "privacy") },
      { label: t("nav.terms"), path: sitePath(locale, "terms") },
      { label: t("nav.support"), path: sitePath(locale, "support") },
    ],
  });
}

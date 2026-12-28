import { translator } from "@porcelain/i18n";
import { sitePages, sitePath } from "@porcelain/i18n/site";
import type { Locale } from "@quintal/i18n/locales";
import { homeMarkdown } from "@quintal/landing/pages";
import { agents, answers, commands, landing } from "../home/landing.ts";

const sections = [
  "about.read",
  "about.evidence",
  "about.changes",
  "about.history",
  "about.local",
] as const;

const block = (lines: string) => ["```sh", lines, "```"];

export function homePage(locale: Locale, origin: URL): string {
  const t = translator(locale);
  const { code, questions } = landing(locale);
  return homeMarkdown({
    origin,
    locale,
    translate: t,
    actions: [code],
    note: t("start.license"),
    sections: [
      {
        title: t("about.claims.title"),
        lines: [
          t("about.claims.lead"),
          "",
          ...answers.map(({ title, body }) => `- ${t(title)}: ${t(body)}`),
        ],
      },
      ...sections.map((name) => ({ title: t(`${name}.title`), lines: [t(`${name}.lead`)] })),
      {
        title: t("about.agents.title"),
        lines: agents.map((name) => `- ${t(name)}: ${t(`${name}.body`)}`),
      },
      {
        title: t("start.title"),
        lines: [
          t("start.lead"),
          "",
          `${t("start.install")}:`,
          "",
          ...block(commands.install),
          "",
          `${t("start.open")}:`,
          "",
          ...block(commands.open),
        ],
      },
    ],
    questions,
    links: sitePages.map((page) => ({ label: t(`nav.${page}`), path: sitePath(locale, page) })),
  });
}

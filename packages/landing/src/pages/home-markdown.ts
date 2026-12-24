import {
  otherLocale,
  siteLocales,
  type LandingOffer,
  type PlansCopy,
  type Question,
  type SiteLocale,
} from "../contracts/index.ts";

type HomeKey =
  | "meta.title"
  | "meta.description"
  | "hero.title"
  | "hero.lead"
  | "faq.title"
  | "md.links"
  | "nav.language"
  | "footer.publisher";

interface MarkdownSection {
  title: string;
  lines: readonly string[];
}

export function markdownPath(locale: SiteLocale): string {
  return locale === "en" ? "/index.md" : `/${locale}.md`;
}

export function markdownPages() {
  return siteLocales.map((locale) => ({
    params: { page: locale === "en" ? "index" : locale },
    props: { locale },
  }));
}

const section = ({ title, lines }: MarkdownSection) => [`## ${title}`, "", ...lines, ""];

export function homeMarkdown({
  origin,
  locale,
  translate,
  actions,
  note,
  sections,
  plans,
  planNotes,
  questions,
  closing = [],
  links,
}: {
  origin: URL;
  locale: SiteLocale;
  translate: (key: HomeKey) => string;
  actions: readonly LandingOffer[];
  note: string;
  sections: readonly MarkdownSection[];
  plans: PlansCopy;
  planNotes: readonly string[];
  questions: readonly Question[];
  closing?: readonly MarkdownSection[];
  links: readonly { label: string; path: string }[];
}): string {
  const link = (label: string, path: string) => `[${label}](${new URL(path, origin).href})`;
  const actionLinks = actions.map(({ label, href }) =>
    href === undefined ? label : link(label, href),
  );
  return [
    `# ${translate("meta.title")}`,
    "",
    `> ${translate("meta.description")}`,
    "",
    ...section({ title: translate("hero.title"), lines: [translate("hero.lead")] }),
    ...(actionLinks.length === 1 ? actionLinks : actionLinks.map((action) => `- ${action}`)),
    "",
    note,
    "",
    ...sections.flatMap(section),
    ...section({
      title: plans.title,
      lines: [
        `- ${plans.yearly.name}: ${plans.yearly.price}. ${plans.yearly.perMonth}. ${plans.yearly.badge}.`,
        `- ${plans.monthly.name}: ${plans.monthly.price}. ${plans.monthly.note}.`,
        "",
        plans.includes.title,
        "",
        ...plans.includes.features.map((feature) => `- ${feature}`),
        "",
        `### ${plans.trial.title}`,
        "",
        ...plans.trial.steps.map((step) => `- ${step.when}: ${step.what}`),
        ...planNotes.flatMap((line) => ["", line]),
      ],
    }),
    `## ${translate("faq.title")}`,
    "",
    ...questions.flatMap((entry) => [`### ${entry.question}`, "", entry.answer, ""]),
    ...closing.flatMap(section),
    ...section({
      title: translate("md.links"),
      lines: [
        `- ${link(translate("nav.language"), markdownPath(otherLocale(locale)))}`,
        ...links.map(({ label, path }) => `- ${link(label, path)}`),
      ],
    }),
    translate("footer.publisher"),
    "",
  ].join("\n");
}

import { translator, type TranslationKey } from "@porcelain/i18n";
import { repositoryUrl, sitePath } from "@porcelain/i18n/site";
import { linkCommand } from "@porcelain/web/link-command";
import type { LandingAction, Question } from "@quintal/landing/contracts";
import type { Locale } from "@quintal/i18n/locales";

export const commands = {
  install: [
    `git clone ${repositoryUrl}.git`,
    "cd quintal",
    "pnpm install --frozen-lockfile",
    "pnpm --filter @porcelain/web build",
    "pnpm --filter @porcelain/daemon start",
  ].join("\n"),
  open: linkCommand,
};

const plainQuestions = ["faq.same", "faq.wrong", "faq.cost"] as const;

export const answers = [
  { mark: "proven", title: "claim.proven", body: "about.claims.proven" },
  { mark: "doubt", title: "claim.doubt", body: "about.claims.doubt" },
  { mark: "stale", title: "claim.stale", body: "about.claims.stale" },
] as const satisfies readonly { mark: string; title: TranslationKey; body: TranslationKey }[];

export const agents = ["about.agents.check", "about.agents.send", "about.agents.any"] as const;

export function landing(locale: Locale) {
  const t = translator(locale);
  const run: LandingAction = { label: t("landing.run"), href: "#start", action: "run" };
  const code: LandingAction = { label: t("landing.code"), href: repositoryUrl, action: "code" };
  const questions: Question[] = [
    {
      question: t("faq.leaves"),
      answer: t("faq.leaves.answer"),
      link: { text: t("faq.data.link"), href: sitePath(locale, "privacy") },
    },
    ...plainQuestions.map((key) => ({ question: t(key), answer: t(`${key}.answer`) })),
    {
      question: t("faq.work"),
      answer: t("faq.work.answer"),
      link: { text: t("faq.work.link"), href: sitePath(locale, "support") },
    },
  ];
  return { run, code, questions };
}

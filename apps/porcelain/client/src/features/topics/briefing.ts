import type { Evidence, Topic, TopicDetail } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import { dateWords } from "../../words.ts";

interface Language {
  t: Translate;
  locale: Locale;
}

export interface Made {
  readonly revision: string | null;
  readonly when: string;
  readonly earlier: boolean;
}

const writers = { builder: "briefing.builder", reader: "briefing.reader" } as const;

const made = ({ t }: Language, headSha: string | null, when: string, topic: Topic): Made => ({
  revision: headSha && t("briefing.revision", { revision: headSha.slice(0, 7) }),
  when,
  earlier: headSha !== null && headSha !== topic.headSha,
});

export function proofMade(language: Language, { headSha, addedAt }: Evidence, topic: Topic) {
  if (!headSha || !addedAt) return undefined;
  const when = language.t("evidence.added", { when: dateWords(language.locale).day(addedAt) });
  return made(language, headSha, when, topic);
}

export const briefingPage = ({ explainers }: TopicDetail) =>
  explainers.find(({ kind }) => kind === "explainer") ??
  explainers.find(({ kind }) => kind === "walkthrough");

export function briefingOf(language: Language, detail: TopicDetail) {
  const page = briefingPage(detail);
  if (!page) return undefined;
  const { t, locale } = language;
  const { writtenBy, headSha, updatedAt } = page;
  const when = t("briefing.updated", { when: dateWords(locale).day(updatedAt) });
  return {
    page,
    writer: t(writtenBy ? writers[writtenBy] : "briefing.unknown"),
    made: made(language, headSha, when, detail.topic),
  };
}

import type { TopicDetail } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";

const writers = { builder: "briefing.builder", reader: "briefing.reader" } as const;

export function briefingOf(t: Translate, { topic, explainers }: TopicDetail) {
  const { summary } = topic;
  const page =
    explainers.find(({ kind }) => kind === "explainer") ??
    explainers.find(({ kind }) => kind === "walkthrough");
  if (!page) return undefined;
  const { writtenBy, headSha } = page;
  const heading = page.title === topic.title && summary ? summary : page.title;
  return {
    page,
    heading,
    body: heading === summary ? "" : summary,
    writer: t(writtenBy ? writers[writtenBy] : "briefing.unknown"),
    revision: headSha && t("briefing.revision", { revision: headSha.slice(0, 7) }),
    earlier: headSha !== null && headSha !== topic.headSha,
  };
}

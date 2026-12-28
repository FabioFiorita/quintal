import { translator } from "@porcelain/i18n";
import type { SampleAdditions } from "@porcelain/web/sample";
import type { Locale } from "@quintal/i18n/locales";
import earlierPatch from "./earlier.patch?raw";
import firstPatch from "./first.patch?raw";
import afterEn from "./recordings/after-en.webm";
import afterStillEn from "./recordings/after-en.webp";
import afterPtBr from "./recordings/after-pt-br.webm";
import afterStillPtBr from "./recordings/after-pt-br.webp";
import beforeEn from "./recordings/before-en.webm";
import beforeStillEn from "./recordings/before-en.webp";
import beforePtBr from "./recordings/before-pt-br.webm";
import beforeStillPtBr from "./recordings/before-pt-br.webp";

const recordings = {
  en: { before: [beforeEn, beforeStillEn], after: [afterEn, afterStillEn] },
  "pt-BR": { before: [beforePtBr, beforeStillPtBr], after: [afterPtBr, afterStillPtBr] },
} as const satisfies Record<Locale, unknown>;

const topicId = "sample";
const at = "2026-01-05T12:00:00.000Z";

export const answerId = "saved-after-paying";
export const recordingId = "twice";

const order = {
  sha: "9d3b61f0c7a4",
  author: "Marta",
  authoredAt: "2025-11-18T09:30:00.000Z",
  subject: "Send the money before calling an order refunded",
};

const first = {
  sha: "31e8d5a09bc2",
  author: "Marta",
  authoredAt: "2025-10-02T15:10:00.000Z",
  subject: "Refund an order from its page",
  body: "",
};

export function sampleAdditions(locale: Locale): SampleAdditions {
  const t = translator(locale);
  const recording = (side: "before" | "after") => {
    const [video, still] = recordings[locale][side];
    return { path: video, posterPath: still.src, label: t(`demo.twice.${side}`) };
  };
  return {
    explainers: [
      {
        kind: "explainer",
        title: t("page.title"),
        entry: locale,
        writtenBy: "builder",
        headSha: null,
        updatedAt: at,
      },
    ],
    evidence: [
      {
        id: recordingId,
        topicId,
        kind: "video",
        groupTitle: "",
        title: t("demo.twice"),
        caption: t("demo.twice.caption"),
        note: "",
        before: recording("before"),
        after: recording("after"),
        sortOrder: 0,
      },
      {
        id: "sent",
        topicId,
        kind: "metric",
        groupTitle: "",
        title: t("demo.sent"),
        caption: t("demo.sent.caption"),
        note: "",
        metric: {
          before: locale === "en" ? "48.00" : "48,00",
          after: locale === "en" ? "24.00" : "24,00",
          delta: t("demo.sent.less"),
        },
        sortOrder: 1,
      },
    ],
    earlier: [
      {
        commit: {
          ...order,
          body: "A refused card left orders marked as refunded with nothing sent.",
        },
        patch: earlierPatch,
      },
      { commit: first, patch: firstPatch },
    ],
    history: [
      {
        id: answerId,
        topicId,
        mode: "why",
        question: t("demo.question"),
        headSha: order.sha,
        answer: { how: [t("demo.how")], why: [t("demo.why")], unknown: [t("demo.unknown")] },
        citations: [
          { ...order, kind: "commit", mark: "order", note: "" },
          {
            kind: "file",
            mark: "code",
            path: "src/refunds/refund.ts",
            startLine: 7,
            endLine: 8,
            excerpt: "",
            note: "",
          },
        ],
        answeredBy: "claude",
        problem: null,
        askedAt: at,
      },
    ],
  };
}

import type { Translate } from "@capshug/i18n";
import type { Repetition } from "../medicine-form/draft.ts";
import type { FirstRunFlow } from "./flow.ts";

export type Trouble = Extract<FirstRunFlow["steps"][number], { id: "trouble" }>["options"][number];

export interface ReplyFacts {
  readonly repetition: Repetition;
  readonly counted: boolean;
}

// The one place that words Capshug's answer to each thing that gets in the way, so the
// trouble step and the reveal can't promise different things. A medicine taken when needed
// has no reminders or set times, and nothing warns before a stock nobody counted runs out.
export function replyFor(t: Translate, trouble: Trouble, facts: ReplyFacts): string {
  const whenNeeded = facts.repetition === "when_needed";
  switch (trouble) {
    case "forgetting":
      return whenNeeded
        ? t("onboarding.troubleReply.forgettingWhenNeeded")
        : t("onboarding.troubleReply.forgetting");
    case "times":
      return whenNeeded
        ? t("onboarding.troubleReply.timesWhenNeeded")
        : t("onboarding.troubleReply.times");
    case "stock":
      if (whenNeeded) {
        return facts.counted
          ? t("onboarding.troubleReply.stockWhenNeeded")
          : t("onboarding.troubleReply.stockWhenNeededNotCounted");
      }
      return facts.counted
        ? t("onboarding.troubleReply.stock")
        : t("onboarding.troubleReply.stockNotCounted");
    case "unsure":
      return t("onboarding.troubleReply.unsure");
    case "caring":
      return t("onboarding.troubleReply.caring");
  }
}

export function troubleReplies(t: Translate, facts: ReplyFacts): Record<Trouble, string> {
  return {
    forgetting: replyFor(t, "forgetting", facts),
    unsure: replyFor(t, "unsure", facts),
    stock: replyFor(t, "stock", facts),
    times: replyFor(t, "times", facts),
    caring: replyFor(t, "caring", facts),
  };
}

// The reveal repeats the same words, leaving out a counted stock, which its stock row
// already shows, and, for a medicine taken when needed, the replies about set times.
export function revealReplies(t: Translate, troubles: readonly Trouble[], facts: ReplyFacts) {
  const whenNeeded = facts.repetition === "when_needed";
  return troubles
    .filter(
      (trouble) =>
        !(trouble === "stock" && facts.counted) &&
        !(whenNeeded && (trouble === "forgetting" || trouble === "times")),
    )
    .map((trouble) => ({ key: trouble, label: replyFor(t, trouble, facts) }));
}

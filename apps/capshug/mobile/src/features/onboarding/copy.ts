import type { DoseUnit, DoseVerb } from "@capshug/contracts";
import type { Translate } from "@capshug/i18n";
import type { OnboardingCopy } from "@quintal/onboarding/mobile";
import type { Repetition } from "../medicine-form/draft.ts";
import type { FirstRunFlow } from "./flow.ts";
import { troubleReplies } from "./replies.ts";

export interface CopyFacts {
  readonly repetition: Repetition;
  readonly time: string | null;
  readonly manyTimes: boolean;
  readonly taken: boolean;
  readonly counted: boolean;
  readonly verb: DoseVerb;
  readonly unit: DoseUnit;
}

function revealTitle(t: Translate, facts: CopyFacts) {
  if (facts.repetition === "when_needed" || facts.time === null) {
    return t("onboarding.revealWhenNeeded");
  }
  if (facts.manyTimes) {
    return t("onboarding.revealMany");
  }
  return t("onboarding.revealAt", { time: facts.time });
}

export function onboardingCopy(t: Translate, facts: CopyFacts): OnboardingCopy<FirstRunFlow> {
  return {
    start: t("onboarding.start"),
    signIn: t("onboarding.signIn"),
    continue: t("onboarding.continue"),
    back: t("onboarding.back"),
    position: (position, count) => t("onboarding.position", { position, total: count }),
    problem: (problem) =>
      problem === "missing" ? t("onboarding.pickOne") : t("onboarding.pickFromList"),
    steps: {
      promise: { title: t("onboarding.promise"), lead: t("onboarding.promiseLead") },
      medicine: { title: t("onboarding.medicine"), lead: t("onboarding.medicineLead") },
      how_often: { title: t("onboarding.howOften", { context: facts.verb }) },
      times:
        facts.repetition === "every_few_hours"
          ? { title: t("onboarding.timesFirst"), lead: t("onboarding.timesFirstLead") }
          : { title: t("onboarding.times", { context: facts.verb }) },
      stock: {
        title: facts.unit === "count" ? t("onboarding.stock") : t("onboarding.stockMuch"),
        ...(facts.repetition === "when_needed" ? {} : { lead: t("onboarding.stockLead") }),
      },
      take: facts.taken
        ? {
            title:
              facts.repetition === "every_day"
                ? t("onboarding.takeDoneDaily")
                : t("onboarding.takeDone"),
          }
        : {
            title: t("onboarding.take", { context: facts.verb }),
            lead: t("onboarding.takeLead"),
          },
      trouble: {
        title: t("onboarding.trouble"),
        lead: t("onboarding.troubleLead"),
        options: {
          forgetting: t("onboarding.trouble.forgetting"),
          unsure: t("onboarding.trouble.unsure"),
          stock: t("onboarding.trouble.stock"),
          times: t("onboarding.trouble.times"),
        },
        replies: troubleReplies(t, facts),
      },
      found_us: {
        title: t("onboarding.foundUs"),
        lead: t("onboarding.foundUsLead"),
        options: {
          app_store: t("onboarding.foundUs.app_store"),
          friend_or_family: t("onboarding.foundUs.friend_or_family"),
          instagram: t("onboarding.foundUs.instagram"),
          tiktok: t("onboarding.foundUs.tiktok"),
          youtube: t("onboarding.foundUs.youtube"),
          google: t("onboarding.foundUs.google"),
          somewhere_else: t("onboarding.foundUs.somewhere_else"),
        },
      },
      preparing: {
        title: t("onboarding.preparing"),
        lines: [
          t("onboarding.preparingToday"),
          ...(facts.repetition === "when_needed" ? [] : [t("onboarding.preparingReminders")]),
          ...(facts.counted
            ? [
                facts.unit === "count"
                  ? t("onboarding.preparingPacks")
                  : t("onboarding.preparingLevel"),
              ]
            : []),
        ],
      },
      reveal: { title: revealTitle(t, facts) },
      save_plan: { title: t("onboarding.savePlan"), lead: t("onboarding.savePlanLead") },
    },
  };
}

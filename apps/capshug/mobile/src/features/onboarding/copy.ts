import type { DoseUnit, DoseVerb } from "@capshug/contracts";
import type { Translate } from "@capshug/i18n";
import type { OnboardingCopy } from "@quintal/onboarding/mobile";
import type { Repetition } from "../medicine-form/draft.ts";
import type { FirstRunFlow } from "@capshug/client";
import { troubleReplies } from "./replies.ts";

export interface CopyFacts {
  readonly repetition: Repetition;
  readonly time: string | null;
  readonly manyTimes: boolean;
  readonly taken: boolean;
  readonly counted: boolean;
  readonly verb: DoseVerb;
  readonly unit: DoseUnit;
  readonly caredFor: string | null;
}

export function howOftenTitle(t: Translate, verb: DoseVerb, caredFor: string | null) {
  return caredFor
    ? t("onboarding.howOftenFor", { person: caredFor, context: verb })
    : t("onboarding.howOften", { context: verb });
}

function timesTitle(t: Translate, { verb, caredFor }: CopyFacts) {
  return caredFor
    ? t("onboarding.timesFor", { person: caredFor, context: verb })
    : t("onboarding.times", { context: verb });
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
      for_whom: { title: t("onboarding.forWhom") },
      medicine: {
        title: facts.caredFor
          ? t("onboarding.medicineFor", { person: facts.caredFor })
          : t("onboarding.medicine"),
        lead: t("onboarding.medicineLead"),
      },
      how_often: { title: howOftenTitle(t, facts.verb, facts.caredFor) },
      times:
        facts.repetition === "every_few_hours"
          ? { title: t("onboarding.timesFirst"), lead: t("onboarding.timesFirstLead") }
          : { title: timesTitle(t, facts) },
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
      reveal: { title: revealTitle(t, facts) },
      save_plan: {
        title: t("onboarding.savePlan"),
        lead: t("onboarding.savePlanLead"),
        signIn: { title: t("onboarding.savePlanSignIn"), lead: t("onboarding.savePlanLead") },
      },
    },
  };
}

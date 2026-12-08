import type { DoseUnit, DoseVerb } from "@capshug/contracts";
import type { Translate } from "@capshug/i18n";
import type { OnboardingCopy } from "@quintal/onboarding/mobile";
import type { Repetition } from "../medicine-form/draft.ts";
import type { FirstRunFlow } from "./flow.ts";

export interface CopyFacts {
  readonly repetition: Repetition;
  readonly time: string | null;
  readonly manyTimes: boolean;
  readonly taken: boolean;
  readonly counted: boolean;
  readonly verb: DoseVerb;
  readonly unit: DoseUnit;
}

type Answers = { readonly for_whom?: readonly string[] };

const forSomeone = (answers: Answers) => answers.for_whom?.[0] === "someone";

function revealTitle(t: Translate, facts: CopyFacts, someone: boolean) {
  if (facts.repetition === "when_needed" || facts.time === null) {
    return t("onboarding.revealWhenNeeded");
  }
  if (facts.manyTimes) {
    return someone ? t("onboarding.revealManySomeone") : t("onboarding.revealMany");
  }
  return someone
    ? t("onboarding.revealAtSomeone", { time: facts.time })
    : t("onboarding.revealAt", { time: facts.time });
}

export function onboardingCopy(t: Translate, facts: CopyFacts): OnboardingCopy<FirstRunFlow> {
  return {
    start: t("onboarding.start"),
    signIn: { prompt: t("onboarding.signIn.prompt"), link: t("onboarding.signIn.link") },
    continue: t("onboarding.continue"),
    back: t("onboarding.back"),
    position: (position, count) => t("onboarding.position", { position, total: count }),
    problem: (problem) =>
      problem === "missing" ? t("onboarding.pickOne") : t("onboarding.pickFromList"),
    steps: {
      promise: { title: t("onboarding.promise"), lead: t("onboarding.promiseLead") },
      for_whom: {
        title: t("onboarding.forWhom"),
        options: { me: t("onboarding.forWhom.me"), someone: t("onboarding.forWhom.someone") },
      },
      medicine: (answers) => ({
        title: forSomeone(answers) ? t("onboarding.medicineSomeone") : t("onboarding.medicine"),
        lead: t("onboarding.medicineLead"),
      }),
      how_often: (answers) => ({
        title: forSomeone(answers)
          ? t("onboarding.howOftenSomeone", { context: facts.verb })
          : t("onboarding.howOften", { context: facts.verb }),
      }),
      times: (answers) =>
        facts.repetition === "every_few_hours"
          ? { title: t("onboarding.timesFirst"), lead: t("onboarding.timesFirstLead") }
          : {
              title: forSomeone(answers)
                ? t("onboarding.timesSomeone", { context: facts.verb })
                : t("onboarding.times", { context: facts.verb }),
            },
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
          caring: t("onboarding.trouble.caring"),
        },
        replies:
          facts.repetition === "when_needed"
            ? {
                forgetting: t("onboarding.troubleReplyWhenNeeded.forgetting"),
                unsure: t("onboarding.troubleReply.unsure"),
                stock: t("onboarding.troubleReplyWhenNeeded.stock"),
                times: t("onboarding.troubleReplyWhenNeeded.times"),
                caring: t("onboarding.troubleReply.caring"),
              }
            : {
                forgetting: t("onboarding.troubleReply.forgetting"),
                unsure: t("onboarding.troubleReply.unsure"),
                stock: t("onboarding.troubleReply.stock"),
                times: t("onboarding.troubleReply.times"),
                caring: t("onboarding.troubleReply.caring"),
              },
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
      reveal: (answers) => ({ title: revealTitle(t, facts, forSomeone(answers)) }),
      save_plan: { title: t("onboarding.savePlan"), lead: t("onboarding.savePlanLead") },
    },
  };
}

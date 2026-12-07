import type { Translate } from "@capshug/i18n";
import type { OnboardingCopy } from "@quintal/onboarding/mobile";
import type { FirstRunFlow } from "./flow.ts";

export function onboardingCopy(t: Translate): OnboardingCopy<FirstRunFlow> {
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
      demo: { title: t("onboarding.demo"), lead: t("onboarding.demoLead") },
      medicines: {
        title: t("onboarding.medicines"),
        options: {
          one_or_two: t("onboarding.medicines.one_or_two"),
          three_to_five: t("onboarding.medicines.three_to_five"),
          six_or_more: t("onboarding.medicines.six_or_more"),
          caregiver: t("onboarding.medicines.caregiver"),
        },
      },
      trouble: {
        title: t("onboarding.trouble"),
        options: {
          forgetting: t("onboarding.trouble.forgetting"),
          times: t("onboarding.trouble.times"),
          stock: t("onboarding.trouble.stock"),
        },
      },
      preparing: {
        title: t("onboarding.preparing"),
        lines: [
          t("onboarding.preparingToday"),
          t("onboarding.preparingReminders"),
          t("onboarding.preparingPacks"),
        ],
      },
      reveal: { title: t("onboarding.reveal") },
      save_plan: { title: t("onboarding.savePlan"), lead: t("onboarding.savePlanLead") },
    },
  };
}

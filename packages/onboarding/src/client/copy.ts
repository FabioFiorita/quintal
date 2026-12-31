import { useAppLanguage } from "@quintal/i18n/language";
import type { AppCopy, Copy } from "../contracts/screen.ts";
import type { OnboardingWords } from "../locales/index.ts";

export function useCopy({ steps, ...copy }: AppCopy): Copy {
  const { t } = useAppLanguage<OnboardingWords>();
  return {
    ...copy,
    problem: (problem, { max }) =>
      ({
        missing: t("onboarding.problem.missing"),
        too_few: t("onboarding.problem.tooFew"),
        too_many: t("onboarding.problem.tooMany", { max: `${max}` }),
        unknown_option: t("onboarding.problem.unknownOption"),
      })[problem],
    start: t("onboarding.start"),
    signIn: t("onboarding.signIn"),
    continue: t("onboarding.continue"),
    back: t("onboarding.back"),
    position: (position, count) =>
      t("onboarding.position", { position: `${position}`, total: `${count}` }),
    steps: {
      ...steps,
      found_us: {
        title: t("onboarding.foundUs.title"),
        lead: t("onboarding.foundUs.lead"),
        options: {
          app_store: t("onboarding.foundUs.appStore"),
          friend_or_family: t("onboarding.foundUs.friendOrFamily"),
          instagram: t("onboarding.foundUs.instagram"),
          tiktok: t("onboarding.foundUs.tiktok"),
          youtube: t("onboarding.foundUs.youtube"),
          google: t("onboarding.foundUs.google"),
          somewhere_else: t("onboarding.foundUs.somewhereElse"),
        },
      },
    },
  };
}

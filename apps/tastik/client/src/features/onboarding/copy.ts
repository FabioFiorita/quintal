import type { OnboardingCopy } from "@quintal/onboarding/contracts";
import type { Translate } from "@tastik/i18n";
import type { SharedWith, StarterItem, StarterListName, TastikOnboarding } from "./flow.ts";

export function onboardingCopy(t: Translate): OnboardingCopy<TastikOnboarding> {
  return {
    start: t("onboarding.start"),
    signIn: { prompt: t("onboarding.signIn.prompt"), link: t("onboarding.signIn.link") },
    continue: t("onboarding.continue"),
    back: t("onboarding.back"),
    position: (position, count) => t("onboarding.position", { position, total: count }),
    problem: (problem, { max }) =>
      ({
        missing: t("onboarding.problem.missing"),
        too_few: t("onboarding.problem.tooFew"),
        too_many: t("onboarding.problem.tooMany", { max }),
        unknown_option: t("onboarding.problem.unknownOption"),
      })[problem],
    steps: {
      promise: { title: t("onboarding.promise.title"), lead: t("onboarding.promise.lead") },
      demo: { title: t("onboarding.demo.title"), lead: t("onboarding.demo.lead") },
      lists_most: {
        title: t("onboarding.listsMost.title"),
        options: {
          groceries: t("onboarding.listsMost.groceries"),
          tasks: t("onboarding.listsMost.tasks"),
          counts: t("onboarding.listsMost.counts"),
          expenses: t("onboarding.listsMost.expenses"),
          packing: t("onboarding.listsMost.packing"),
        },
      },
      shares_with: {
        title: t("onboarding.sharesWith.title"),
        options: {
          just_me: t("onboarding.sharesWith.justMe"),
          partner_or_family: t("onboarding.sharesWith.partnerOrFamily"),
          small_team: t("onboarding.sharesWith.smallTeam"),
        },
      },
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
      setting_up: {
        title: t("onboarding.settingUp.title"),
        lines: [t("onboarding.settingUp.kind"), t("onboarding.settingUp.items")],
      },
      starter_list: {
        title: t("onboarding.starterList.title"),
        lead: t("onboarding.starterList.lead"),
      },
      save_list: {
        title: t("onboarding.saveList.title"),
        lead: t("onboarding.saveList.lead"),
      },
    },
  };
}

export function starterListWords(t: Translate) {
  const names: Record<StarterListName, string> = {
    groceries: t("onboarding.starter.groceries"),
    tasks: t("onboarding.starter.tasks"),
    counts: t("onboarding.starter.counts"),
    expenses: t("onboarding.starter.expenses"),
    packing: t("onboarding.starter.packing"),
  };
  const sharing: Record<SharedWith, string> = {
    just_me: t("onboarding.share.justMe"),
    partner_or_family: t("onboarding.share.partnerOrFamily"),
    small_team: t("onboarding.share.smallTeam"),
  };
  const items: Record<StarterItem, string> = {
    milk: t("onboarding.item.milk"),
    bread: t("onboarding.item.bread"),
    apples: t("onboarding.item.apples"),
    coffee: t("onboarding.item.coffee"),
    plan_week: t("onboarding.item.planWeek"),
    fix_shelf: t("onboarding.item.fixShelf"),
    call_plumber: t("onboarding.item.callPlumber"),
    water: t("onboarding.item.water"),
    pages: t("onboarding.item.pages"),
    walks: t("onboarding.item.walks"),
    groceries: t("onboarding.item.groceries"),
    dinner: t("onboarding.item.dinner"),
    gas: t("onboarding.item.gas"),
    passport: t("onboarding.item.passport"),
    charger: t("onboarding.item.charger"),
    sunscreen: t("onboarding.item.sunscreen"),
    swimsuit: t("onboarding.item.swimsuit"),
  };
  return { names, sharing, items };
}

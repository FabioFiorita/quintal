import type { OnboardingCopy } from "@quintal/onboarding/contracts";
import type { Translate } from "@tastik/i18n";
import {
  forgettingLine,
  starterLists,
  type HelpLine,
  type SharedWith,
  type StarterItem,
  type StarterListName,
  type TastikOnboarding,
  type TastikOnboardingAnswers,
} from "./flow.ts";

export function onboardingCopy(t: Translate): OnboardingCopy<TastikOnboarding> {
  const starter = starterListWords(t);
  const help = helpWords(t);
  const ready: Record<SharedWith, string> = {
    just_me: t("onboarding.settingUp.share.justMe"),
    household: t("onboarding.settingUp.share.household"),
    friends_or_team: t("onboarding.settingUp.share.friendsOrTeam"),
  };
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
      demo: ({ lists_most }) => {
        const name = lists_most?.[0] ?? "groceries";
        return {
          title: t("onboarding.demo.title", { name: starter.names[name] }),
          lead: t(`onboarding.demo.lead.${starterLists[name].kind}`),
        };
      },
      lists_most: {
        title: t("onboarding.listsMost.title"),
        lead: t("onboarding.listsMost.lead"),
        options: {
          groceries: t("onboarding.listsMost.groceries"),
          packing: t("onboarding.listsMost.packing"),
          home: t("onboarding.listsMost.home"),
          counts: t("onboarding.listsMost.counts"),
          expenses: t("onboarding.listsMost.expenses"),
        },
      },
      shares_with: {
        title: t("onboarding.sharesWith.title"),
        lead: t("onboarding.sharesWith.lead"),
        options: {
          just_me: t("onboarding.sharesWith.justMe"),
          household: t("onboarding.sharesWith.household"),
          friends_or_team: t("onboarding.sharesWith.friendsOrTeam"),
        },
      },
      gets_in_way: (answers) => ({
        title: t("onboarding.getsInWay.title"),
        lead: t("onboarding.getsInWay.lead"),
        options: {
          scattered: t("onboarding.getsInWay.scattered"),
          forgetting: t("onboarding.getsInWay.forgetting"),
          losing_count: t("onboarding.getsInWay.losingCount"),
          costs_by_hand: t("onboarding.getsInWay.costsByHand"),
          nagging_apps: t("onboarding.getsInWay.naggingApps"),
          who_does_what: t("onboarding.getsInWay.whoDoesWhat"),
        },
        replies: {
          scattered: help.scattered,
          forgetting: help[forgettingLine(answers)],
          losing_count: help.losing_count,
          costs_by_hand: help.costs_by_hand,
          nagging_apps: help.nagging_apps,
          who_does_what: help.who_does_what,
        },
      }),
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
      setting_up: ({ lists_most, shares_with }) => {
        const name = lists_most?.[0] ?? "groceries";
        return {
          title: t("onboarding.settingUp.title", { name: starter.names[name] }),
          lines: [
            t(`onboarding.settingUp.kind.${starterLists[name].kind}`),
            t("onboarding.settingUp.items"),
            ready[shares_with?.[0] ?? "just_me"],
          ],
        };
      },
      starter_list: ({ lists_most }) => ({
        title: t("onboarding.starterList.title", {
          name: starter.names[lists_most?.[0] ?? "groceries"],
        }),
        lead: t("onboarding.starterList.lead"),
        action: t("onboarding.starterList.save"),
      }),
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
    packing: t("onboarding.starter.packing"),
    home: t("onboarding.starter.home"),
    counts: t("onboarding.starter.counts"),
    expenses: t("onboarding.starter.expenses"),
  };
  const sharing: Record<SharedWith, string> = {
    just_me: t("onboarding.share.justMe"),
    household: t("onboarding.share.household"),
    friends_or_team: t("onboarding.share.friendsOrTeam"),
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

export function helpsTitle(
  t: Translate,
  answers: Partial<Pick<TastikOnboardingAnswers, "gets_in_way">>,
): string {
  return (answers.gets_in_way ?? []).length > 0
    ? t("onboarding.helps.title")
    : t("onboarding.helps.titleNonePicked");
}

export function helpWords(t: Translate): Record<HelpLine, string> {
  return {
    scattered: t("onboarding.helps.scattered"),
    forgetting_family: t("onboarding.helps.forgettingFamily"),
    forgetting_group: t("onboarding.helps.forgettingGroup"),
    forgetting_alone: t("onboarding.helps.forgettingAlone"),
    losing_count: t("onboarding.helps.losingCount"),
    costs_by_hand: t("onboarding.helps.costsByHand"),
    nagging_apps: t("onboarding.helps.naggingApps"),
    who_does_what: t("onboarding.helps.whoDoesWhat"),
  };
}

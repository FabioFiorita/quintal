import type { TranslateWords } from "@quintal/i18n";
import { dayMonthAndYear } from "@quintal/i18n/days";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";
import type { SubscriptionWords } from "../locales/index.ts";

type StatusWords = Pick<
  SubscriptionWords,
  | "deleteAccount.keepsRenewing"
  | "subscription.ends"
  | "subscription.forGood"
  | "subscription.monthly"
  | "subscription.renews"
  | "subscription.trialEnds"
  | "subscription.yearly"
> & { "deleteAccount.cancelsWeb": string };

interface SubscriptionSummary {
  active: boolean | undefined;
  plan: string | null;
  status: string | null;
}

export function subscriptionSummary({
  t,
  locale,
  subscription,
  management,
  none,
}: {
  t: TranslateWords<StatusWords>;
  locale: string;
  subscription: Subscription | undefined;
  management: SubscriptionManagement | undefined;
  none: string;
}): SubscriptionSummary {
  if (!subscription) return { active: undefined, plan: null, status: null };
  if (!subscription.active) return { active: false, plan: null, status: none };
  if (subscription.expiresAt === null) {
    return { active: true, plan: null, status: t("subscription.forGood") };
  }
  if (!management) return { active: true, plan: null, status: null };
  const date = dayMonthAndYear(locale, subscription.expiresAt);
  const status = !management.renews
    ? t("subscription.ends", { date })
    : management.trial
      ? t("subscription.trialEnds", { date })
      : t("subscription.renews", { date });
  return {
    active: true,
    plan: management.plan === null ? null : t(`subscription.${management.plan}`),
    status,
  };
}

export function renewalAfterDeleting(
  t: TranslateWords<StatusWords>,
  management: SubscriptionManagement | undefined,
) {
  if (!management?.renews) return undefined;
  return management.store === "web"
    ? { warning: t("deleteAccount.cancelsWeb"), manageUrl: null }
    : { warning: t("deleteAccount.keepsRenewing"), manageUrl: management.url };
}

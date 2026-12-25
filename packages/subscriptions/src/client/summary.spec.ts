import { describe, expect, test } from "vitest";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";
import { subscriptionSummary, type SubscriptionWords } from "./summary.ts";

const words = {
  en: {
    plans: { yearly: "Yearly plan", monthly: "Monthly plan" },
    renews: (date) => `Renews on ${date}.`,
    trialEnds: (date) => `Free until ${date}.`,
    ends: (date) => `Ends on ${date}.`,
    forGood: "No end date.",
    none: "No subscription.",
  },
  "pt-BR": {
    plans: { yearly: "Plano anual", monthly: "Plano mensal" },
    renews: (date) => `Renova em ${date}.`,
    trialEnds: (date) => `Grátis até ${date}.`,
    ends: (date) => `Termina em ${date}.`,
    forGood: "Sem data para terminar.",
    none: "Sem assinatura.",
  },
} satisfies Record<string, SubscriptionWords>;

const until = "2027-01-04T15:00:00.000Z";
const active: Subscription = { active: true, expiresAt: until };
const yearly: SubscriptionManagement = {
  store: "app_store",
  renews: true,
  url: "https://apps.apple.com/account/subscriptions",
  plan: "yearly",
  trial: false,
};

function summary(
  locale: keyof typeof words,
  subscription: Subscription | undefined,
  management: SubscriptionManagement | undefined,
) {
  return subscriptionSummary({
    subscription,
    management,
    words: words[locale],
    writeDate: (instant) =>
      new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(
        Date.parse(instant),
      ),
  });
}

describe("the subscription summary", () => {
  test("SET-1: names the plan, and says when the free trial ends or when it renews or ends", () => {
    const monthly = { ...yearly, plan: "monthly" } as const;
    expect(summary("en", active, { ...yearly, trial: true })).toEqual({
      active: true,
      plan: "Yearly plan",
      status: "Free until January 4, 2027.",
    });
    expect(summary("en", active, yearly)).toEqual({
      active: true,
      plan: "Yearly plan",
      status: "Renews on January 4, 2027.",
    });
    expect(summary("en", active, monthly)).toEqual({
      active: true,
      plan: "Monthly plan",
      status: "Renews on January 4, 2027.",
    });
    expect(summary("en", active, { ...monthly, renews: false })).toEqual({
      active: true,
      plan: "Monthly plan",
      status: "Ends on January 4, 2027.",
    });
  });

  test("says when there is no subscription, or no end date, without a plan", () => {
    expect(summary("pt-BR", { active: false, expiresAt: null }, undefined)).toEqual({
      active: false,
      plan: null,
      status: "Sem assinatura.",
    });
    expect(summary("en", { active: true, expiresAt: null }, undefined)).toEqual({
      active: true,
      plan: null,
      status: "No end date.",
    });
  });

  test("says nothing until it knows whether a dated subscription renews", () => {
    expect(summary("en", undefined, yearly)).toEqual({
      active: undefined,
      plan: null,
      status: null,
    });
    expect(summary("en", active, undefined)).toEqual({ active: true, plan: null, status: null });
  });
});

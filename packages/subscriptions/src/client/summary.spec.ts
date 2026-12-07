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
  test.each([
    {
      locale: "en",
      trial: { plan: "Yearly plan", status: "Free until January 4, 2027." },
      yearly: { plan: "Yearly plan", status: "Renews on January 4, 2027." },
      monthly: { plan: "Monthly plan", status: "Renews on January 4, 2027." },
      cancelled: { plan: "Monthly plan", status: "Ends on January 4, 2027." },
    },
    {
      locale: "pt-BR",
      trial: { plan: "Plano anual", status: "Grátis até 4 de janeiro de 2027." },
      yearly: { plan: "Plano anual", status: "Renova em 4 de janeiro de 2027." },
      monthly: { plan: "Plano mensal", status: "Renova em 4 de janeiro de 2027." },
      cancelled: { plan: "Plano mensal", status: "Termina em 4 de janeiro de 2027." },
    },
  ] as const)(
    "SET-1: names the plan, and says when the free trial ends or when it renews or ends ($locale)",
    (said) => {
      const monthly = { ...yearly, plan: "monthly" } as const;
      expect(summary(said.locale, active, { ...yearly, trial: true })).toEqual({
        active: true,
        ...said.trial,
      });
      expect(summary(said.locale, active, yearly)).toEqual({ active: true, ...said.yearly });
      expect(summary(said.locale, active, monthly)).toEqual({ active: true, ...said.monthly });
      expect(summary(said.locale, active, { ...monthly, renews: false })).toEqual({
        active: true,
        ...said.cancelled,
      });
    },
  );

  test("a trial that won't renew says when it ends, not when it's free until", () => {
    expect(summary("en", active, { ...yearly, trial: true, renews: false })).toEqual({
      active: true,
      plan: "Yearly plan",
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

  test("names no plan when the store doesn't say which", () => {
    expect(summary("en", active, { ...yearly, plan: null })).toEqual({
      active: true,
      plan: null,
      status: "Renews on January 4, 2027.",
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

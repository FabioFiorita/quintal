import { createTranslator } from "@quintal/i18n";
import { describe, expect, test } from "vitest";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";
import { subscriptionWording } from "../locales/index.ts";
import { renewalAfterDeleting, subscriptionSummary } from "./summary.ts";

const words = { ...subscriptionWording("App").en, "deleteAccount.cancelsWeb": "It is canceled." };
const t = createTranslator({ en: words, "pt-BR": words })("en") as Parameters<
  typeof renewalAfterDeleting
>[0];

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
  subscription: Subscription | undefined,
  management: SubscriptionManagement | undefined,
) {
  return subscriptionSummary({
    t,
    subscription,
    management,
    none: "No subscription.",
    writeDate: (instant) => instant.slice(0, 10),
  });
}

describe("the subscription summary", () => {
  test("SET-1: names the plan, and says when the free trial ends or when it renews or ends", () => {
    const monthly = { ...yearly, plan: "monthly" } as const;
    expect(summary(active, { ...yearly, trial: true })).toEqual({
      active: true,
      plan: "Yearly plan",
      status: "Your free week ends on 2027-01-04, and your plan starts then.",
    });
    expect(summary(active, yearly)).toEqual({
      active: true,
      plan: "Yearly plan",
      status: "Your subscription renews on 2027-01-04.",
    });
    expect(summary(active, { ...monthly, renews: false })).toEqual({
      active: true,
      plan: "Monthly plan",
      status: "Your subscription ends on 2027-01-04.",
    });
  });

  test("says when there is no subscription, or no end date, without a plan", () => {
    expect(summary({ active: false, expiresAt: null }, undefined)).toEqual({
      active: false,
      plan: null,
      status: "No subscription.",
    });
    expect(summary({ active: true, expiresAt: null }, undefined)).toEqual({
      active: true,
      plan: null,
      status: "Your subscription has no end date.",
    });
  });

  test("says nothing until it knows whether a dated subscription renews", () => {
    expect(summary(undefined, yearly)).toEqual({ active: undefined, plan: null, status: null });
    expect(summary(active, undefined)).toEqual({ active: true, plan: null, status: null });
  });
});

test("only a plan that renews is worth a warning before the account goes", () => {
  expect(renewalAfterDeleting(t, undefined)).toBeUndefined();
  expect(renewalAfterDeleting(t, { ...yearly, renews: false })).toBeUndefined();
  expect(renewalAfterDeleting(t, yearly)).toEqual({
    warning: "Your subscription keeps renewing until you cancel it.",
    manageUrl: yearly.url,
  });
  expect(renewalAfterDeleting(t, { ...yearly, store: "web" })).toEqual({
    warning: "It is canceled.",
    manageUrl: null,
  });
});

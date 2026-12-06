import { describe, expect, test } from "vitest";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";
import { subscriptionStatusLine, type SubscriptionStatusWords } from "./status-line.ts";

const words = {
  en: {
    renews: (date) => `Renews on ${date}.`,
    ends: (date) => `Ends on ${date}.`,
    forGood: "No end date.",
    none: "No subscription.",
  },
  "pt-BR": {
    renews: (date) => `Renova em ${date}.`,
    ends: (date) => `Termina em ${date}.`,
    forGood: "Sem data para terminar.",
    none: "Sem assinatura.",
  },
} satisfies Record<string, SubscriptionStatusWords>;

const until = "2027-01-04T15:00:00.000Z";
const renewing: SubscriptionManagement = {
  store: "app_store",
  renews: true,
  url: "https://apps.apple.com/account/subscriptions",
};
const cancelled: SubscriptionManagement = { ...renewing, renews: false };

function line(
  locale: keyof typeof words,
  subscription: Subscription | undefined,
  management: SubscriptionManagement | undefined,
) {
  return subscriptionStatusLine({
    subscription,
    management,
    words: words[locale],
    writeDate: (instant) =>
      new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(
        Date.parse(instant),
      ),
  });
}

describe("the subscription status line", () => {
  test.each([
    {
      locale: "en",
      renews: "Renews on January 4, 2027.",
      ends: "Ends on January 4, 2027.",
      forGood: "No end date.",
      none: "No subscription.",
    },
    {
      locale: "pt-BR",
      renews: "Renova em 4 de janeiro de 2027.",
      ends: "Termina em 4 de janeiro de 2027.",
      forGood: "Sem data para terminar.",
      none: "Sem assinatura.",
    },
  ] as const)("says when it renews, ends, never ends, or that there is none ($locale)", (said) => {
    expect(line(said.locale, { active: true, expiresAt: until }, renewing)).toBe(said.renews);
    expect(line(said.locale, { active: true, expiresAt: until }, cancelled)).toBe(said.ends);
    expect(line(said.locale, { active: true, expiresAt: null }, undefined)).toBe(said.forGood);
    expect(line(said.locale, { active: false, expiresAt: null }, undefined)).toBe(said.none);
  });

  test("says nothing until it knows whether a dated subscription renews", () => {
    expect(line("en", undefined, renewing)).toBeNull();
    expect(line("en", { active: true, expiresAt: until }, undefined)).toBeNull();
  });
});

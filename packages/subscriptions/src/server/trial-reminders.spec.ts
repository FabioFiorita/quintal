import { expect, test } from "vitest";
import { trialEndingEmail } from "./trial-reminders.ts";

const words = {
  "trialEmail.subject": "Your free week ends on {{date}}",
  "trialEmail.preheader": "Your plan starts on {{date}}.",
  "trialEmail.heading": "Your free week ends soon",
  "trialEmail.intro": "It ends on {{date}}.",
  "trialEmail.keep": "Nothing to do.",
  "trialEmail.manageOnPhone": "Manage it in Settings.",
  "trialEmail.openSubscriptions": "Open Subscriptions",
  "email.fallback": "Or open this link:",
};
const webWords = {
  "trialEmail.manageOnWeb": "Manage it from Account.",
  "trialEmail.openAccount": "Open Account",
};
const product = {
  brand: { name: "Example", accent: "#0f766e", onAccent: "#ffffff" },
  wording: { en: words, "pt-BR": words },
};

test("the reminder names the day in the person's time zone and links to where that subscription is managed", () => {
  const email = trialEndingEmail({
    ...product,
    soldOnWeb: {
      accountUrl: "https://example.test/account",
      wording: { en: webWords, "pt-BR": webWords },
    },
  });
  expect(email.stores).toEqual(["app_store", "web"]);
  const trial = {
    locale: "en",
    timeZone: "America/Sao_Paulo",
    endsAt: "2026-12-10T01:30:00.000Z",
  } as const;
  const onPhone = email.write({ ...trial, store: "app_store" });
  expect(onPhone.subject).toBe("Your free week ends on December 9");
  expect(onPhone.text).toContain("https://apps.apple.com/account/subscriptions");
  const onWeb = email.write({ ...trial, store: "web" });
  expect(onWeb.text).toContain("It ends on December 9. Manage it from Account.");
  expect(onWeb.text).toContain("https://example.test/account");
});

test("a product that isn't sold on the web reminds only about the App Store", () => {
  expect(trialEndingEmail({ ...product, soldOnWeb: null }).stores).toEqual(["app_store"]);
});

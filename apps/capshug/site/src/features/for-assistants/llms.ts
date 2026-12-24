import { llmsText } from "@quintal/landing/pages";
import { pricing, translator } from "@capshug/i18n";
import { appStoreUrl, sitePath } from "@capshug/i18n/site";
import { onAppStore, supportEmail } from "../../site.ts";
import { landing } from "../home/landing.ts";

export function assistantSummary(origin: URL, released = onAppStore): string {
  return llmsText({
    origin,
    name: "Capshug",
    translator,
    about: [
      "What it does:",
      "",
      ...landing("en").plans.includes.features.map((feature) => `- ${feature}`),
      "",
      "The home page describes each one.",
      "",
      released
        ? `Get it on the App Store: ${appStoreUrl}`
        : "Capshug isn't out yet. It's coming soon to the App Store.",
    ],
    pricing,
    freeWeek: "the first week free",
    path: sitePath,
    pages: [
      { page: "privacy", title: "Privacy", about: "what the app and the site keep" },
      { page: "terms", title: "Terms", about: "the terms for the app and this site" },
      { page: "support", title: "Support", about: `write to ${supportEmail}` },
    ],
  });
}

import { translator } from "@porcelain/i18n";
import { repositoryUrl, supportEmail } from "@porcelain/i18n/site";
import { llmsText } from "@quintal/landing/pages";

export function assistantSummary(origin: URL): string {
  const t = translator("en");
  return llmsText({
    origin,
    name: "Porcelain",
    translator,
    about: [
      t("about.local.lead"),
      "",
      `${t("start.lead")} ${t("start.license")}`,
      "",
      `Code: ${repositoryUrl}`,
      "",
      t("faq.cost.answer"),
    ],
    pages: [
      { page: "privacy", title: "Privacy", about: "what stays on your computer and what doesn't" },
      { page: "terms", title: "Terms", about: "the terms for the app and this site" },
      { page: "support", title: "Support", about: `write to ${supportEmail}` },
    ],
  });
}

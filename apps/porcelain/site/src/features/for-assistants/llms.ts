import { llmsText } from "@quintal/landing/pages";
import { translator } from "@porcelain/i18n";
import { released, supportEmail, type SitePage } from "@porcelain/i18n/site";

export function assistantSummary(origin: URL): string {
  return llmsText<SitePage>({
    origin,
    name: "Porcelain",
    translator,
    about: released ? [] : ["Porcelain isn't out yet."],
    pages: [
      {
        page: "privacy",
        title: "Privacy",
        about: "what Porcelain keeps about a person and their code, why, and how to ask about it",
      },
      { page: "terms", title: "Terms", about: "the terms for using Porcelain and this site" },
      { page: "support", title: "Support", about: `write to ${supportEmail}` },
      {
        page: "download",
        title: "Porcelain for Mac",
        about: "the latest Mac app for Apple silicon, or a note that it isn't out yet",
      },
    ],
  });
}

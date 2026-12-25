import { appLink, limits, phoneOrigins } from "@capshug/contracts";
import { wording } from "@capshug/i18n";
import type { ServerProduct } from "@quintal/server";

export const capshug: ServerProduct = {
  brand: { name: "Capshug", accent: "#6d3be6", onAccent: "#ffffff", darkAccent: "#bba4ff" },
  emailFrom: "Capshug <account@capshug.fabiofiorita.com>",
  appLink,
  wording,
  trustedOrigins: phoneOrigins,
  soldOnWeb: null,
  aiRequestsPerMonth: limits.aiDraftsPerMonth,
};

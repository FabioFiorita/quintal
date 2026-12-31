import type { ServerProduct } from "@quintal/server";
import { appSchemes, limits } from "@tastik/contracts";
import { wording } from "@tastik/i18n";

export const tastik: ServerProduct = {
  brand: { name: "Tastik", accent: "#bb4d00", onAccent: "#fffbeb" },
  emailFrom: "Tastik <account@tastik.fabiofiorita.com>",
  schemes: appSchemes,
  wording,
  desktopSignIn: { wording },
  soldOnWeb: { accountPath: "/app/account", wording },
  aiRequestsPerMonth: limits.aiRequestsPerMonth,
};

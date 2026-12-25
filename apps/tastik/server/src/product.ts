import type { ServerProduct } from "@quintal/server";
import { appLink, desktopSignInReturn, limits, phoneOrigins } from "@tastik/contracts";
import { wording } from "@tastik/i18n";

export const desktopOrigin = "tastik://app";

export const tastik: ServerProduct = {
  brand: { name: "Tastik", accent: "#bb4d00", onAccent: "#fffbeb" },
  emailFrom: "Tastik <account@tastik.fabiofiorita.com>",
  appLink,
  wording,
  trustedOrigins: [desktopOrigin, ...phoneOrigins],
  desktopSignIn: { returnTo: desktopSignInReturn, wording },
  soldOnWeb: { accountPath: "/app/account", wording },
  aiRequestsPerMonth: limits.aiRequestsPerMonth,
};

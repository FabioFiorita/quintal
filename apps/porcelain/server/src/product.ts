import { desktopOrigin } from "@porcelain/contracts";
import { accountWording } from "@quintal/auth/wording";
import type { AccountProduct } from "@quintal/server";

const shared = accountWording("Porcelain");

export const porcelain = {
  brand: { name: "Porcelain", accent: "#1d4f91", onAccent: "#ffffff", darkAccent: "#9cc2f5" },
  emailFrom: "Porcelain <account@porcelain.fabiofiorita.com>",
  appLink: desktopOrigin,
  wording: {
    en: {
      ...shared.en,
      "verifyEmail.intro": "Confirm this email is yours and your Porcelain account is ready.",
    },
    "pt-BR": {
      ...shared["pt-BR"],
      "verifyEmail.intro": "Confirme que este e-mail é seu e sua conta no Porcelain fica pronta.",
    },
  },
  trustedOrigins: [desktopOrigin],
} satisfies AccountProduct;

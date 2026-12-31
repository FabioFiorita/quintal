import { desktopOrigin, desktopSignInReturn, phoneOrigins } from "@porcelain/contracts";
import { accountWording } from "@quintal/auth/wording";
import type { AccountProduct } from "@quintal/server";

const shared = accountWording("Porcelain");

const wording = {
  en: {
    ...shared.en,
    "verifyEmail.intro": "Confirm this email is yours and your Porcelain account is ready.",
  },
  "pt-BR": {
    ...shared["pt-BR"],
    "verifyEmail.intro": "Confirme que este e-mail é seu e sua conta no Porcelain fica pronta.",
  },
};

export const porcelain = {
  brand: { name: "Porcelain", accent: "#161b1d", onAccent: "#f9fbfb", darkAccent: "#e3e7e8" },
  emailFrom: "Porcelain <account@porcelain.fabiofiorita.com>",
  appLink: desktopOrigin,
  wording,
  desktopSignIn: { returnTo: desktopSignInReturn, wording },
  trustedOrigins: [desktopOrigin, ...phoneOrigins],
} satisfies AccountProduct;

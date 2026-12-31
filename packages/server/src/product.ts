import { phoneOrigins, schemeOn, windowOrigins, type AppSchemes } from "@quintal/auth/contracts";
import {
  accountEmails,
  createAuth,
  desktopSignInPage,
  emailConfirmedPage,
  type AccountEmailWording,
  type AccountPageBrand,
  type AuthOptions,
  type DesktopSignInWording,
  type EmailConfirmedWording,
  type ServerWording,
} from "@quintal/auth/server";
import type { SendEmail } from "@quintal/email";
import {
  trialEndingEmail,
  type SoldOnWeb,
  type TrialEmailWording,
} from "@quintal/subscriptions/server";

export const productOrigins = (schemes: AppSchemes) => [
  ...windowOrigins(schemes),
  ...phoneOrigins(schemes),
];

export interface AccountProduct {
  brand: AccountPageBrand;
  emailFrom: string;
  wording: ServerWording<AccountEmailWording | EmailConfirmedWording>;
  schemes: AppSchemes;
  desktopSignIn?: { wording: ServerWording<DesktopSignInWording> };
}

export interface ServerProduct extends AccountProduct {
  wording: ServerWording<AccountEmailWording | EmailConfirmedWording | TrialEmailWording>;
  soldOnWeb: (Pick<SoldOnWeb, "wording"> & { accountPath: string }) | null;
  aiRequestsPerMonth: number;
}

export function productAuth(
  { brand, wording, schemes, desktopSignIn }: AccountProduct,
  {
    origin,
    ...options
  }: Omit<
    AuthOptions,
    "issuer" | "baseURL" | "trustedOrigins" | "emailConfirmedPage" | "desktopSignIn"
  > & { origin: string },
) {
  return createAuth({
    ...options,
    issuer: brand.name,
    baseURL: origin,
    trustedOrigins: [origin, ...productOrigins(schemes)],
    emailConfirmedPage: emailConfirmedPage({ wording, brand, schemes }),
    desktopSignIn: desktopSignIn && {
      returnTo: `${schemeOn(schemes, origin)}://sign-in`,
      page: desktopSignInPage({ wording: desktopSignIn.wording, brand }),
    },
  });
}

export function productAccountEmails({ brand, wording }: AccountProduct, send: SendEmail) {
  return accountEmails({ send, wording, brand });
}

export function productTrialEmail({ brand, wording, soldOnWeb }: ServerProduct, origin: string) {
  return trialEndingEmail({
    brand,
    wording,
    soldOnWeb: soldOnWeb && {
      accountUrl: origin + soldOnWeb.accountPath,
      wording: soldOnWeb.wording,
    },
  });
}

import { escapeHtml } from "@quintal/email";
import { localeFrom, type Locale } from "@quintal/i18n/locales";
import { schemeOn, type AppSchemes } from "../contracts/app-schemes.ts";
import type { ServerWording } from "./email.ts";
import {
  accountPage,
  accountPageIcon,
  accountPageResponse,
  openAppButton,
  type AccountPageBrand,
} from "./page.ts";

export const emailConfirmedPath = "/api/auth/email-confirmed";

export type EmailConfirmedWording =
  | "emailConfirmed.title"
  | "emailConfirmed.lead"
  | "emailExpired.title"
  | "emailExpired.lead"
  | "accountPage.open";

export type EmailConfirmedPage = (request: Request) => Response;

export function emailConfirmedLanding(locale: Locale) {
  return `${emailConfirmedPath}?lang=${locale}`;
}

const wordKeys = {
  confirmed: { title: "emailConfirmed.title", lead: "emailConfirmed.lead", icon: "done" },
  expired: { title: "emailExpired.title", lead: "emailExpired.lead", icon: "expired" },
} as const;

type Outcome = keyof typeof wordKeys;

export function emailConfirmedPage({
  wording,
  brand,
  schemes,
}: {
  wording: ServerWording<EmailConfirmedWording>;
  brand: AccountPageBrand;
  schemes: AppSchemes;
}): EmailConfirmedPage {
  return (request) => {
    const url = new URL(request.url);
    const locale = localeFrom(
      url.searchParams.get("lang") ?? request.headers.get("accept-language"),
    );
    const outcome: Outcome = url.searchParams.has("error") ? "expired" : "confirmed";
    const t = (key: EmailConfirmedWording) => escapeHtml(wording[locale][key]);
    const title = t(wordKeys[outcome].title);
    const open = openAppButton({
      userAgent: request.headers.get("user-agent") ?? "",
      appLink: `${schemeOn(schemes, url.href)}://`,
      label: t("accountPage.open"),
    });
    return accountPageResponse(
      accountPage({
        locale,
        brand,
        title,
        styles: open.styles,
        body: `<div class="card ${outcome}">
${accountPageIcon(wordKeys[outcome].icon)}
<h1>${title}</h1>
<p>${t(wordKeys[outcome].lead)}</p>${open.html}
</div>`,
      }),
    );
  };
}

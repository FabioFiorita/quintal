import { escapeHtml } from "@quintal/email";
import { localeFrom, type AccountEmailLocale } from "./email.ts";
import {
  accountPage,
  accountPageIcon,
  accountPageResponse,
  returnButtonStyles,
  type AccountPageBrand,
} from "./page.ts";

export const emailConfirmedPath = "/api/auth/email-confirmed";

export type EmailConfirmedWording =
  | "emailConfirmed.title"
  | "emailConfirmed.lead"
  | "emailExpired.title"
  | "emailExpired.lead"
  | "accountPage.open";

export type TranslateEmailConfirmed = (
  locale: AccountEmailLocale,
  key: EmailConfirmedWording,
) => string;

export type EmailConfirmedPage = (request: Request) => Response;

export function emailConfirmedLanding(locale: AccountEmailLocale) {
  return `${emailConfirmedPath}?lang=${locale}`;
}

const wording = {
  confirmed: { title: "emailConfirmed.title", lead: "emailConfirmed.lead", icon: "done" },
  expired: { title: "emailExpired.title", lead: "emailExpired.lead", icon: "expired" },
} as const;

type Outcome = keyof typeof wording;

const phoneBrowser = /\b(?:Android|iPhone|iPad|iPod)\b/;
const macBrowser = /\bMacintosh\b/;

const touchOnlyStyles = `a.button.on-touch { display: none; }
@media (pointer: coarse) { a.button.on-touch { display: block; } }
`;

function appButtonClass(userAgent: string) {
  if (phoneBrowser.test(userAgent)) return "button";
  if (macBrowser.test(userAgent)) return "button on-touch";
  return undefined;
}

export function emailConfirmedPage({
  translate,
  brand,
  appLink,
}: {
  translate: TranslateEmailConfirmed;
  brand: AccountPageBrand;
  appLink: string;
}): EmailConfirmedPage {
  return (request) => {
    const url = new URL(request.url);
    const locale = localeFrom(
      url.searchParams.get("lang") ?? request.headers.get("accept-language"),
    );
    const outcome: Outcome = url.searchParams.has("error") ? "expired" : "confirmed";
    const t = (key: EmailConfirmedWording) => escapeHtml(translate(locale, key));
    const title = t(wording[outcome].title);
    const buttonClass = appButtonClass(request.headers.get("user-agent") ?? "");
    const open = buttonClass
      ? `\n<a class="${buttonClass}" href="${escapeHtml(appLink)}">${t("accountPage.open")}</a>`
      : "";
    return accountPageResponse(
      accountPage({
        locale,
        brand,
        title,
        styles: buttonClass ? returnButtonStyles + touchOnlyStyles : "",
        body: `<div class="card ${outcome}">
${accountPageIcon(wording[outcome].icon)}
<h1>${title}</h1>
<p>${t(wording[outcome].lead)}</p>${open}
</div>`,
      }),
    );
  };
}

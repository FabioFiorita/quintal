export type AccountEmailKind = "verify_email" | "reset_password";

export type AccountEmailLocale = "en" | "pt-BR";

export interface AccountEmail {
  kind: AccountEmailKind;
  email: string;
  link: string;
  locale: AccountEmailLocale;
}

export type SendAccountEmail = (message: AccountEmail) => Promise<void>;

export function localeFrom(acceptLanguage: string | null | undefined): AccountEmailLocale {
  return acceptLanguage?.trim().toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}

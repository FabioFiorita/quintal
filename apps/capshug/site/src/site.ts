import { siteOrigin } from "@capshug/i18n/site";

export const onAppStore: boolean = false;

export const supportEmail = "support@capshug.fabiofiorita.com";

export function siteUrl(site: URL | undefined): URL {
  return site ?? new URL(siteOrigin);
}

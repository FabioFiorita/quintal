import { siteOrigin } from "@capshug/i18n/site";

export const onAppStore: boolean = false;

export function siteUrl(site: URL | undefined): URL {
  return site ?? new URL(siteOrigin);
}

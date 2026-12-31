import { siteOrigin } from "@porcelain/i18n/site";

export function siteUrl(site: URL | undefined): URL {
  return site ?? new URL(siteOrigin);
}

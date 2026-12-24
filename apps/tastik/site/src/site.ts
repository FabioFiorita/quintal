import { siteOrigin } from "@tastik/i18n/site";

export const onAppStore: boolean = false;

export function siteUrl(site: URL | undefined): URL {
  return site ?? new URL(siteOrigin);
}

export const connectorUrl = new URL("/api/mcp", siteOrigin).href;

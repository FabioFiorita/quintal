import { accountServers, appIds, appSchemes } from "@porcelain/contracts";
import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import type { DesktopProject } from "../../../tooling/release/desktop-build.ts";

export const porcelainDesktop: DesktopProject = {
  directory: import.meta.dirname,
  product: "porcelain",
  description: "Know what your agents changed before you merge it.",
  category: { mac: "public.app-category.developer-tools", linux: "Development" },
  version: appVersion.version,
  apps: {
    production: {
      name: "Porcelain",
      scheme: appSchemes.production,
      appId: appIds.production,
      webLinksAppId: appIds.production,
      server: accountServers.production,
    },
    preview: {
      name: "Porcelain Preview",
      scheme: appSchemes.preview,
      appId: appIds.preview,
      webLinksAppId: appIds.preview,
      server: accountServers.preview,
    },
  },
  programs: ["cli", "daemon"],
  folders: { migrations: "../daemon/src/migrations" },
};

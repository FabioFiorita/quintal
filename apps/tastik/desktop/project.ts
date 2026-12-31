import { appSchemes } from "@tastik/contracts";
import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import type { DesktopProject } from "../../../tooling/release/desktop-build.ts";

export const tastikDesktop: DesktopProject = {
  directory: import.meta.dirname,
  product: "tastik",
  description: "Lists that tick, count, add up and move along.",
  category: { mac: "public.app-category.productivity", linux: "Utility" },
  version: appVersion.version,
  apps: {
    production: {
      name: "Tastik",
      scheme: appSchemes.production,
      appId: "com.fabiofiorita.tastik",
      webLinksAppId: "com.fabiofiorita.Tastik",
      server: "https://tastik.fabiofiorita.com",
    },
    preview: {
      name: "Tastik Preview",
      scheme: appSchemes.preview,
      appId: "com.fabiofiorita.tastik.preview",
      server: "https://preview.tastik.fabiofiorita.com",
    },
  },
};

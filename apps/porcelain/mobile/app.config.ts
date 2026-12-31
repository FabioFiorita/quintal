import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import type { ExpoConfig } from "expo/config";
import { withEntitlementsPlist } from "expo/config-plugins";
import { phoneAppConfig } from "../../../tooling/release/phone-app-config.ts";
import identity from "./identity.json" with { type: "json" };

const preview = process.env.EXPO_PUBLIC_PORCELAIN_VARIANT === "preview";

const config: ExpoConfig = phoneAppConfig({
  mobile: new URL("./", import.meta.url),
  ...(preview ? identity.preview : identity.store),
  slug: "porcelain",
  version: appVersion.version,
  projectId: "e14cdaa2-be46-4c7e-8554-432e5f386871",
  appStoreId: "6796720233",
  font: { family: "Geist", code: "JetBrains Mono" },
  iconBackground: "#f4f6f6",
  darkSplash: "./assets/splash-dark.png",
});

function withoutAppleSignIn(declared: ExpoConfig) {
  return withEntitlementsPlist(declared, (ios) => {
    delete ios.modResults["com.apple.developer.applesignin"];
    return ios;
  });
}

export default withoutAppleSignIn(config);

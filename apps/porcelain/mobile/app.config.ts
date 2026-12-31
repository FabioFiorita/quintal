import { accountServers } from "@porcelain/contracts";
import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import type { ExpoConfig } from "expo/config";
import { withPodfile } from "expo/config-plugins";
import { phoneAppConfig } from "../../../tooling/release/phone-app-config.ts";
import identity from "./identity.json" with { type: "json" };

const variant =
  process.env.EXPO_PUBLIC_PORCELAIN_VARIANT === "development" ? "development" : "production";

const config: ExpoConfig = phoneAppConfig({
  mobile: new URL("./", import.meta.url),
  ...identity[variant],
  slug: "porcelain",
  version: appVersion.version,
  projectId: "e14cdaa2-be46-4c7e-8554-432e5f386871",
  appStoreId: "6796720233",
  nativeSignIn: true,
  siteServices: ["applinks"],
  sites: [new URL(accountServers[variant]).host],
  font: { family: "Geist", code: "JetBrains Mono" },
  iconBackground: "#f4f6f6",
  darkSplash: "./assets/splash-dark.png",
  plugins: ["expo-notifications"],
});

function withAppleKit(declared: ExpoConfig) {
  return withPodfile(declared, (ios) => {
    const modules = "  use_expo_modules!\n";
    const { contents } = ios.modResults;
    if (!contents.includes(modules)) throw new Error("The Podfile has no use_expo_modules! line.");
    ios.modResults.contents = contents.replace(
      modules,
      `${modules}  pod 'QuintalAppleKit', :path => '../../../../packages/apple/ios/Kit'\n`,
    );
    return ios;
  });
}

export default withAppleKit(config);

import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import type { ExpoConfig } from "expo/config";
import { AndroidConfig, withAndroidManifest, withPodfile } from "expo/config-plugins";
import { phoneAppConfig } from "../../../tooling/release/phone-app-config.ts";
import identity from "./identity.json" with { type: "json" };

const isPreview = process.env.EXPO_PUBLIC_PORCELAIN_VARIANT === "preview";

const app = isPreview ? identity.preview : identity.production;

const shared: ExpoConfig = phoneAppConfig({
  mobile: new URL("./", import.meta.url),
  ...app,
  slug: "porcelain",
  version: appVersion.version,
  projectId: "e14cdaa2-be46-4c7e-8554-432e5f386871",
  appStoreId: "6796720233",
  nativeSignIn: true,
  siteServices: ["applinks"],
  font: { family: "Geist", code: "JetBrains Mono" },
  iconBackground: "#f4f6f6",
  darkSplash: "./assets/splash-dark.png",
  plugins: [
    [
      "expo-notifications",
      {
        icon: "./assets/notification-icon.png",
        color: "#4f9d88",
        defaultChannel: "default",
      },
    ],
  ],
});

const config: ExpoConfig = {
  ...shared,
  android: {
    ...shared.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON,
    playStoreUrl: `https://play.google.com/store/apps/details?id=${identity.production.bundleId}`,
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [
          {
            scheme: "https",
            host: `${isPreview ? "preview." : ""}porcelain.fabiofiorita.com`,
            pathPrefix: "/app/topics/",
          },
        ],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
};

function withFirebaseSilentUntilAsked(declared: ExpoConfig) {
  return withAndroidManifest(declared, (android) => {
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      AndroidConfig.Manifest.getMainApplicationOrThrow(android.modResults),
      "firebase_messaging_auto_init_enabled",
      "false",
    );
    return android;
  });
}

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

export default withFirebaseSilentUntilAsked(withAppleKit(config));

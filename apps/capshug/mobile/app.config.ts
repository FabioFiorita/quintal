import { readFileSync } from "node:fs";
import { nativeSignInPlugins } from "@quintal/auth/native-sign-in/expo-plugins";
import appVersion from "@capshug/contracts/app-version.json" with { type: "json" };
import identity from "./identity.json" with { type: "json" };
import type { ExpoConfig } from "expo/config";
import { backgroundColors, mobileTokens } from "../../../tooling/lint/mobile-tokens.ts";

const projectId = "ac43764d-27e0-4347-8650-96dba387a95f";
const violet = "#6d3be6";
const headingFont = "Outfit";
const font = (weight: string) =>
  `node_modules/@expo-google-fonts/outfit/${weight}/Outfit_${weight}.ttf`;
const weights = ["400Regular", "500Medium", "600SemiBold", "700Bold"];
export const headingFontFiles = weights.map(font);
export const revenueCatPaywallFonts = [
  "./assets/fonts/Outfit-Regular.ttf",
  "./assets/fonts/Outfit-Medium.ttf",
  "./assets/fonts/Outfit-SemiBold.ttf",
  "./assets/fonts/Outfit-Bold.ttf",
];
const backgrounds = backgroundColors(
  mobileTokens(readFileSync(new URL("./src/ui/theme.css", import.meta.url), "utf8")),
  "src/ui/theme.css",
);
const preview = process.env.EXPO_PUBLIC_CAPSHUG_VARIANT === "preview";
const { name, scheme, bundleId, appGroup } = preview ? identity.preview : identity.store;
const criticalAlerts = !preview && process.env.EXPO_PUBLIC_CAPSHUG_CRITICAL_ALERTS === "on";
const microphoneReason = "Capshug listens when you tap the microphone to say your medicine.";
const alarmReason = "Capshug rings like an alarm clock at dose time for medicines set to Alarm.";

export const brazilianPermissionReasons = {
  NSMicrophoneUsageDescription:
    "O Capshug ouve quando você toca no microfone para dizer o seu remédio.",
  NSSpeechRecognitionUsageDescription:
    "O Capshug transforma o que você fala em texto para preencher o seu remédio.",
  NSPhotoLibraryUsageDescription:
    "O Capshug lê a caixa do remédio ou a receita na foto que você escolher.",
  NSCameraUsageDescription: "O Capshug lê a caixa do remédio ou a receita na foto que você tirar.",
  NSFaceIDUsageDescription: "Permita que o Capshug use o Face ID.",
  NSAlarmKitUsageDescription:
    "O Capshug toca como um despertador na hora da dose dos remédios com Alarme.",
  NSLocalNetworkUsageDescription:
    "O Expo Dev Launcher usa a rede local para encontrar os servidores de desenvolvimento no seu computador.",
};

const config: ExpoConfig = {
  name,
  slug: "capshug",
  owner: "fabiofiorita",
  version: appVersion.version,
  scheme,
  platforms: ["ios", "android"],
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  backgroundColor: backgrounds.light,
  ios: {
    bundleIdentifier: bundleId,
    appleTeamId: identity.appleTeamId,
    infoPlist: { CFBundleAllowMixedLocalizations: true, NSAlarmKitUsageDescription: alarmReason },
    appStoreUrl: "https://apps.apple.com/app/id1580757092",
    deploymentTarget: "27.0",
    supportsTablet: true,
    associatedDomains: [
      "webcredentials:capshug.fabiofiorita.com",
      "webcredentials:dev.capshug.fabiofiorita.com",
    ],
    config: { usesNonExemptEncryption: false },
    entitlements: {
      "com.apple.security.application-groups": [appGroup],
      "com.apple.developer.usernotifications.time-sensitive": true,
      ...(criticalAlerts ? { "com.apple.developer.usernotifications.critical-alerts": true } : {}),
      "com.apple.developer.private-cloud-compute": true,
    },
  },
  android: {
    package: bundleId,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-foreground.png",
      monochromeImage: "./assets/adaptive-foreground.png",
      backgroundColor: violet,
    },
  },
  plugins: [
    "expo-router",
    ["expo-localization", { supportedLocales: { ios: ["en", "pt-BR"] } }],
    "expo-secure-store",
    "expo-dev-client",
    "@bacons/apple-targets",
    ...nativeSignInPlugins(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID),
    ["expo-notifications", { enableBackgroundRemoteNotifications: true }],
    [
      "expo-image-picker",
      {
        photosPermission: "Capshug reads the medicine box or prescription in the photo you choose.",
        cameraPermission: "Capshug reads the medicine box or prescription in the photo you take.",
        microphonePermission: microphoneReason,
      },
    ],
    [
      "expo-speech-recognition",
      {
        microphonePermission: microphoneReason,
        speechRecognitionPermission:
          "Capshug turns what you say into text to fill in your medicine.",
      },
    ],
    [
      "expo-font",
      {
        android: {
          fonts: [
            {
              fontFamily: headingFont,
              fontDefinitions: weights.map((weight) => ({
                path: font(weight),
                weight: Number(weight.slice(0, 3)),
              })),
            },
            ...revenueCatPaywallFonts,
          ],
        },
        ios: { fonts: headingFontFiles },
      },
    ],
    [
      "expo-splash-screen",
      {
        image: "./assets/splash.png",
        imageWidth: 160,
        resizeMode: "contain",
        backgroundColor: backgrounds.light,
        dark: { image: "./assets/splash.png", backgroundColor: backgrounds.dark },
      },
    ],
  ],
  locales: { "pt-BR": { ios: brazilianPermissionReasons } },
  experiments: { typedRoutes: true, reactCompiler: true },
  runtimeVersion: { policy: "fingerprint" },
  updates: { url: `https://u.expo.dev/${projectId}`, fallbackToCacheTimeout: 5000 },
  extra: { eas: { projectId } },
};

export default config;

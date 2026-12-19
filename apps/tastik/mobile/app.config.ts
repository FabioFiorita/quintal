import { readFileSync } from "node:fs";
import { nativeSignInPlugins } from "@quintal/auth/native-sign-in/expo-plugins";
import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import appGroup from "./app-group.json" with { type: "json" };
import type { ExpoConfig } from "expo/config";
import { backgroundColors, mobileTokens } from "../../../tooling/lint/mobile-tokens.ts";

export const dictationPermissions = {
  microphonePermission: "Tastik listens while you dictate an item.",
  speechRecognitionPermission:
    "Tastik turns what you dictate into text on your iPhone or iPad when it can.",
};

export const brazilianPermissionReasons = {
  NSMicrophoneUsageDescription: "O Tastik ouve enquanto você dita um item.",
  NSSpeechRecognitionUsageDescription:
    "O Tastik transforma o que você dita em texto no seu iPhone ou iPad sempre que possível.",
  NSPhotoLibraryUsageDescription:
    "O Tastik anexa as fotos que você escolher aos itens da sua lista.",
  NSCameraUsageDescription: "O Tastik anexa as fotos que você tirar aos itens da sua lista.",
  NSFaceIDUsageDescription: "Permita que o Tastik use o Face ID.",
  NSLocalNetworkUsageDescription:
    "O Expo Dev Launcher usa a rede local para encontrar os servidores de desenvolvimento no seu computador.",
};

const appId = "com.fabiofiorita.Tastik";
const projectId = "4a325180-d8c3-4541-b7f8-a92f1ab8d3ae";
const fontFamily = "Figtree";
const font = (weight: string) =>
  `node_modules/@expo-google-fonts/figtree/${weight}/Figtree_${weight}.ttf`;
const weights = ["400Regular", "500Medium", "600SemiBold", "700Bold"];
export const revenueCatPaywallFonts = [
  "./assets/fonts/Figtree-Regular.ttf",
  "./assets/fonts/Figtree-Bold.ttf",
];
const backgrounds = backgroundColors(
  mobileTokens(readFileSync(new URL("./src/ui/theme.css", import.meta.url), "utf8")),
  "src/ui/theme.css",
);

const config: ExpoConfig = {
  name: "Tastik",
  slug: "tastik",
  owner: "fabiofiorita",
  version: appVersion.version,
  scheme: "tastik",
  platforms: ["ios", "android"],
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  backgroundColor: backgrounds.light,
  ios: {
    bundleIdentifier: appId,
    appleTeamId: "9QH8M89WF9",
    infoPlist: { CFBundleAllowMixedLocalizations: true },
    appStoreUrl: "https://apps.apple.com/app/id6459197048",
    deploymentTarget: "27.0",
    supportsTablet: true,
    associatedDomains: [
      "webcredentials:tastik.fabiofiorita.com",
      "webcredentials:dev.tastik.fabiofiorita.com",
      "applinks:tastik.fabiofiorita.com",
      "applinks:dev.tastik.fabiofiorita.com",
    ],
    config: { usesNonExemptEncryption: false },
    entitlements: { "com.apple.security.application-groups": [appGroup.id] },
  },
  android: {
    package: appId,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-foreground.png",
      monochromeImage: "./assets/adaptive-foreground.png",
      backgroundColor: "#f4efe6",
    },
  },
  plugins: [
    "expo-router",
    ["expo-localization", { supportedLocales: { ios: ["en", "pt-BR"] } }],
    "expo-secure-store",
    "expo-web-browser",
    "expo-dev-client",
    "@bacons/apple-targets",
    ...nativeSignInPlugins(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID),
    [
      "expo-image-picker",
      {
        photosPermission: "Tastik attaches the photos you choose to your list items.",
        cameraPermission: "Tastik attaches the photos you take to your list items.",
        microphonePermission: dictationPermissions.microphonePermission,
      },
    ],
    ["expo-speech-recognition", dictationPermissions],
    [
      "expo-font",
      {
        android: {
          fonts: [
            {
              fontFamily,
              fontDefinitions: weights.map((weight) => ({
                path: font(weight),
                weight: Number(weight.slice(0, 3)),
              })),
            },
            ...revenueCatPaywallFonts,
          ],
        },
        ios: { fonts: weights.map(font) },
      },
    ],
    [
      "expo-splash-screen",
      {
        image: "./assets/splash.png",
        imageWidth: 160,
        resizeMode: "contain",
        backgroundColor: backgrounds.light,
        dark: { image: "./assets/splash-dark.png", backgroundColor: backgrounds.dark },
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

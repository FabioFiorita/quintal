import { readFileSync } from "node:fs";
import type { ExpoConfig } from "expo/config";
import { backgroundColors, mobileTokens } from "../../../tooling/lint/mobile-tokens.ts";
import { fontFamily } from "./src/ui/font.ts";

export const variants = {
  development: { name: "Tastik Dev", id: "com.fabiofiorita.tastik.dev", scheme: "tastik-dev" },
  preview: {
    name: "Tastik Preview",
    id: "com.fabiofiorita.tastik.preview",
    scheme: "tastik-preview",
  },
} as const;

function variant(name = "development") {
  if (name === "development" || name === "preview") return variants[name];
  throw new Error(
    `Tastik mobile has no "${name}" build yet. The App Store identity for release is the owner's decision.`,
  );
}

export const dictationPermissions = {
  microphonePermission: "Tastik listens while you dictate an item.",
  speechRecognitionPermission:
    "Tastik turns what you dictate into text on your iPhone or iPad when it can.",
};

const identity = variant(process.env.APP_VARIANT);
const projectId = "4a325180-d8c3-4541-b7f8-a92f1ab8d3ae";
const font = (weight: string) =>
  `node_modules/@expo-google-fonts/figtree/${weight}/Figtree_${weight}.ttf`;
const weights = ["400Regular", "500Medium", "600SemiBold", "700Bold"];
export const revenueCatPaywallFonts = [
  "./assets/fonts/Figtree-Regular.ttf",
  "./assets/fonts/Figtree-Bold.ttf",
];
export const backgrounds = backgroundColors(
  mobileTokens(readFileSync(new URL("./src/ui/theme.css", import.meta.url), "utf8")),
  "src/ui/theme.css",
);

const config: ExpoConfig = {
  name: identity.name,
  slug: "tastik",
  owner: "fabiofiorita",
  version: "1.0.0",
  scheme: identity.scheme,
  platforms: ["ios", "android"],
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  backgroundColor: backgrounds.light,
  ios: {
    bundleIdentifier: identity.id,
    appStoreUrl: "https://apps.apple.com/app/id6459197048",
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
  },
  android: {
    package: identity.id,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-foreground.png",
      monochromeImage: "./assets/adaptive-foreground.png",
      backgroundColor: "#f4efe6",
    },
  },
  plugins: [
    "expo-router",
    "expo-localization",
    "expo-secure-store",
    "expo-web-browser",
    "expo-dev-client",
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
  experiments: { typedRoutes: true, reactCompiler: true },
  runtimeVersion: { policy: "fingerprint" },
  updates: { url: `https://u.expo.dev/${projectId}`, fallbackToCacheTimeout: 5000 },
  extra: { eas: { projectId } },
};

export default config;

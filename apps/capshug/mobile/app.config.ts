import type { ExpoConfig } from "expo/config";
import { appStoreUrl } from "./src/store-listing.ts";
import { headingFont } from "./src/ui/font.ts";

export const variants = {
  development: { name: "Capshug Dev", id: "com.fabiofiorita.capshug.dev", scheme: "capshug-dev" },
  preview: {
    name: "Capshug Preview",
    id: "com.fabiofiorita.capshug.preview",
    scheme: "capshug-preview",
  },
} as const;

function variant(name = "development") {
  if (name === "development" || name === "preview") return variants[name];
  throw new Error(`Capshug mobile has no "${name}" build yet. Ask the owner before adding one.`);
}

const identity = variant(process.env.APP_VARIANT);
const paper = "#fbf8ff";
const night = "#140f21";
const violet = "#6d3be6";
const font = (weight: string) =>
  `node_modules/@expo-google-fonts/outfit/${weight}/Outfit_${weight}.ttf`;
const weights = ["400Regular", "500Medium", "600SemiBold", "700Bold"];
export const headingFontFiles = weights.map(font);
const microphoneReason = "Capshug listens when you tap the microphone to say your medicine.";

const config: ExpoConfig = {
  name: identity.name,
  slug: "capshug",
  owner: "fabiofiorita",
  version: "1.0.0",
  scheme: identity.scheme,
  platforms: ["ios", "android"],
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  backgroundColor: paper,
  ios: {
    bundleIdentifier: identity.id,
    appStoreUrl,
    deploymentTarget: "27.0",
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
  },
  android: {
    package: identity.id,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-foreground.png",
      monochromeImage: "./assets/adaptive-foreground.png",
      backgroundColor: violet,
    },
  },
  plugins: [
    "expo-router",
    "expo-localization",
    "expo-secure-store",
    "expo-dev-client",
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
        backgroundColor: paper,
        dark: { image: "./assets/splash.png", backgroundColor: night },
      },
    ],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  runtimeVersion: { policy: "fingerprint" },
};

export default config;

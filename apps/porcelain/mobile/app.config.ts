import { readFileSync } from "node:fs";
import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import type { ExpoConfig } from "expo/config";
import { backgroundColors, mobileTokens } from "../../../tooling/lint/mobile-tokens.ts";
import identity from "./identity.json" with { type: "json" };

const { name, scheme, bundleId } = identity;
const besideTheFirst = process.env.PORCELAIN_BESIDE_THE_FIRST === "true";
const stylesheet = "src/ui/theme.css";
const background = backgroundColors(
  mobileTokens(readFileSync(new URL(stylesheet, import.meta.url), "utf8")),
  stylesheet,
);

const camera = {
  en: "Porcelain reads the code that connects this device to your computer.",
  "pt-BR": "O Porcelain lê o código que conecta este aparelho ao seu computador.",
};

const heading = "node_modules/@expo-google-fonts/schibsted-grotesk";
const mono = "node_modules/@expo-google-fonts/jetbrains-mono";
const headingFiles = {
  600: `${heading}/600SemiBold/SchibstedGrotesk_600SemiBold.ttf`,
  700: `${heading}/700Bold/SchibstedGrotesk_700Bold.ttf`,
};
const monoFiles = {
  400: `${mono}/400Regular/JetBrainsMono_400Regular.ttf`,
  600: `${mono}/600SemiBold/JetBrainsMono_600SemiBold.ttf`,
};
const definitions = (files: Readonly<Record<number, string>>) =>
  Object.entries(files).map(([weight, path]) => ({ path, weight: Number(weight) }));

const config: ExpoConfig = {
  name,
  slug: scheme,
  owner: "fabiofiorita",
  version: appVersion.version,
  scheme,
  platforms: ["ios", "android"],
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  backgroundColor: background.light,
  ios: {
    bundleIdentifier: besideTheFirst ? "com.fabiofiorita.porcelain.v2" : bundleId,
    deploymentTarget: "27.0",
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      ...(besideTheFirst ? { CFBundleDisplayName: "Porcelain 2" } : {}),
      CFBundleAllowMixedLocalizations: true,
      NSAppTransportSecurity: { NSAllowsArbitraryLoads: true },
    },
  },
  android: {
    package: bundleId,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-foreground.png",
      monochromeImage: "./assets/adaptive-foreground.png",
      backgroundColor: background.light,
    },
  },
  plugins: [
    "expo-router",
    ["expo-localization", { supportedLocales: { ios: ["en", "pt-BR"] } }],
    "expo-secure-store",
    "expo-dev-client",
    [
      "expo-camera",
      { cameraPermission: camera.en, microphonePermission: false, recordAudioAndroid: false },
    ],
    ["expo-build-properties", { android: { usesCleartextTraffic: true } }],
    [
      "expo-font",
      {
        android: {
          fonts: [
            { fontFamily: "Schibsted Grotesk", fontDefinitions: definitions(headingFiles) },
            { fontFamily: "JetBrains Mono", fontDefinitions: definitions(monoFiles) },
          ],
        },
        ios: { fonts: [...Object.values(headingFiles), ...Object.values(monoFiles)] },
      },
    ],
    [
      "expo-splash-screen",
      {
        image: "./assets/splash.png",
        imageWidth: 160,
        resizeMode: "contain",
        backgroundColor: background.light,
        dark: { image: "./assets/splash-dark.png", backgroundColor: background.dark },
      },
    ],
  ],
  locales: { "pt-BR": { ios: { NSCameraUsageDescription: camera["pt-BR"] } } },
  experiments: { typedRoutes: true, reactCompiler: true },
};

export default config;

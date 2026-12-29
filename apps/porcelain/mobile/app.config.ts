import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import type { ExpoConfig } from "expo/config";
import { phoneAppConfig } from "../../../tooling/release/phone-app-config.ts";
import identity from "./identity.json" with { type: "json" };

const preview = process.env.EXPO_PUBLIC_PORCELAIN_VARIANT === "preview";

const camera = {
  en: "Porcelain reads the code that connects this device to your computer.",
  "pt-BR": "O Porcelain lê o código que conecta este aparelho ao seu computador.",
};

const config: ExpoConfig = phoneAppConfig({
  mobile: new URL("./", import.meta.url),
  ...(preview ? identity.preview : identity.store),
  slug: "porcelain",
  version: appVersion.version,
  projectId: "e14cdaa2-be46-4c7e-8554-432e5f386871",
  appStoreId: "6796720233",
  reasons: { camera },
  font: { family: "Schibsted Grotesk", code: "JetBrains Mono" },
  iconBackground: "#efedea",
  darkSplash: "./assets/splash-dark.png",
  infoPlist: { NSAppTransportSecurity: { NSAllowsArbitraryLoads: true } },
  plugins: [
    [
      "expo-camera",
      { cameraPermission: camera.en, microphonePermission: false, recordAudioAndroid: false },
    ],
    ["expo-build-properties", { android: { usesCleartextTraffic: true } }],
  ],
});

export default config;

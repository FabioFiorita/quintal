import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import type { ExpoConfig } from "expo/config";
import { phoneAppConfig } from "../../../tooling/release/phone-app-config.ts";
import identity from "./identity.json" with { type: "json" };

const besideTheFirst = process.env.PORCELAIN_BESIDE_THE_FIRST === "true";

const camera = {
  en: "Porcelain reads the code that connects this device to your computer.",
  "pt-BR": "O Porcelain lê o código que conecta este aparelho ao seu computador.",
};

const config: ExpoConfig = phoneAppConfig({
  mobile: new URL("./", import.meta.url),
  ...identity,
  ...(besideTheFirst && { bundleId: "com.fabiofiorita.porcelain.v2" }),
  slug: "porcelain",
  version: appVersion.version,
  reasons: { camera },
  font: { family: "Schibsted Grotesk", code: "JetBrains Mono" },
  iconBackground: "#efedea",
  darkSplash: "./assets/splash-dark.png",
  infoPlist: {
    ...(besideTheFirst && { CFBundleDisplayName: "Porcelain 2" }),
    NSAppTransportSecurity: { NSAllowsArbitraryLoads: true },
  },
  plugins: [
    [
      "expo-camera",
      { cameraPermission: camera.en, microphonePermission: false, recordAudioAndroid: false },
    ],
    ["expo-build-properties", { android: { usesCleartextTraffic: true } }],
  ],
});

export default config;

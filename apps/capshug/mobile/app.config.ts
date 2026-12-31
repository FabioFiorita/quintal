import appVersion from "@capshug/contracts/app-version.json" with { type: "json" };
import type { ExpoConfig } from "expo/config";
import { phoneAppConfig } from "../../../tooling/release/phone-app-config.ts";
import identity from "./identity.json" with { type: "json" };

const isDev = process.env.EXPO_PUBLIC_CAPSHUG_VARIANT === "development";
const criticalAlerts = !isDev && process.env.EXPO_PUBLIC_CAPSHUG_CRITICAL_ALERTS === "on";

const config: ExpoConfig = phoneAppConfig({
  mobile: new URL("./", import.meta.url),
  ...(isDev ? identity.development : identity.production),
  alternativeAppNames: ["Caps Hug", "Cap Hug"],
  slug: "capshug",
  version: appVersion.version,
  projectId: "ac43764d-27e0-4347-8650-96dba387a95f",
  appStoreId: "1580757092",
  nativeSignIn: true,
  siteServices: ["webcredentials"],
  reasons: {
    photos: {
      en: "Capshug reads the medicine box or prescription in the photo you choose.",
      "pt-BR": "O Capshug lê a caixa do remédio ou a receita na foto que você escolher.",
    },
    camera: {
      en: "Capshug reads the medicine box or prescription in the photo you take.",
      "pt-BR": "O Capshug lê a caixa do remédio ou a receita na foto que você tirar.",
    },
    microphone: {
      en: "Capshug listens when you tap the microphone to say your medicine.",
      "pt-BR": "O Capshug ouve quando você toca no microfone para dizer o seu remédio.",
    },
    speech: {
      en: "Capshug turns what you say into text to fill in your medicine.",
      "pt-BR": "O Capshug transforma o que você fala em texto para preencher o seu remédio.",
    },
    alarms: {
      en: "Capshug rings like an alarm clock at dose time for medicines set to Alarm.",
      "pt-BR": "O Capshug toca como um despertador na hora da dose dos remédios com Alarme.",
    },
  },
  font: { family: "Outfit", paywallStyles: ["Regular", "Medium", "SemiBold", "Bold"] },
  iconBackground: "#6d3be6",
  darkSplash: "./assets/splash.png",
  entitlements: {
    "com.apple.developer.usernotifications.time-sensitive": true,
    ...(criticalAlerts && { "com.apple.developer.usernotifications.critical-alerts": true }),
  },
  plugins: [["expo-notifications", { enableBackgroundRemoteNotifications: true }]],
});

export default config;

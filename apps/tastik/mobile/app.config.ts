import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import type { ExpoConfig } from "expo/config";
import { phoneAppConfig } from "../../../tooling/release/phone-app-config.ts";
import identity from "./identity.json" with { type: "json" };

const isDev = process.env.EXPO_PUBLIC_TASTIK_VARIANT === "development";

const config: ExpoConfig = phoneAppConfig({
  mobile: new URL("./", import.meta.url),
  ...(isDev ? identity.development : identity.production),
  slug: "tastik",
  version: appVersion.version,
  projectId: "4a325180-d8c3-4541-b7f8-a92f1ab8d3ae",
  appStoreId: "6459197048",
  nativeSignIn: true,
  siteServices: ["webcredentials", "applinks"],
  reasons: {
    photos: {
      en: "Tastik attaches the photos you choose to your list items.",
      "pt-BR": "O Tastik anexa as fotos que você escolher aos itens da sua lista.",
    },
    camera: {
      en: "Tastik attaches the photos you take to your list items.",
      "pt-BR": "O Tastik anexa as fotos que você tirar aos itens da sua lista.",
    },
    microphone: {
      en: "Tastik listens while you dictate an item.",
      "pt-BR": "O Tastik ouve enquanto você dita um item.",
    },
    speech: {
      en: "Tastik turns what you dictate into text on your iPhone or iPad when it can.",
      "pt-BR":
        "O Tastik transforma o que você dita em texto no seu iPhone ou iPad sempre que possível.",
    },
  },
  font: { family: "Figtree", paywallStyles: ["Regular", "Bold"] },
  iconBackground: "#f4efe6",
  darkSplash: "./assets/splash-dark.png",
  plugins: ["expo-web-browser"],
});

export default config;

import { readFileSync } from "node:fs";
import { backgroundColors, mobileTokens } from "../lint/mobile-tokens.ts";

/** Why the app asks for a permission, as iOS shows it. Android takes the English one. */
interface Reason {
  readonly en: string;
  readonly "pt-BR": string;
}

interface PhoneAppSettings {
  /** The app's own folder, whose src/ui/theme.css gives the launch screen its background. */
  readonly mobile: URL;
  readonly name: string;
  /** What Siri may hear instead of the name. Apple reads up to three. */
  readonly alternativeAppNames?: readonly string[];
  readonly slug: string;
  readonly version: string;
  readonly scheme: string;
  readonly bundleId: string;
  /** Only for an app with a widget, which reads the group's folder. */
  readonly appGroup?: string;
  /** Expo's ID for the project, which its builds and updates belong to. */
  readonly projectId?: string;
  readonly appStoreId?: string;
  /** Only for an app that people sign in to with Apple or Google. */
  readonly nativeSignIn?: boolean;
  /** What the app's own site does on an iPhone: offer saved passwords, open links in the app. */
  readonly siteServices?: readonly ("webcredentials" | "applinks")[];
  /** The hosts of that site. Both of the product's, unless each of its two apps opens only its own. */
  readonly sites?: readonly string[];
  readonly reasons?: {
    /** Both only for an app that takes and chooses photos. */
    readonly camera?: Reason;
    readonly photos?: Reason;
    /** Both only for an app that turns speech into text. */
    readonly microphone?: Reason;
    readonly speech?: Reason;
    /** Only for an app that rings alarms. */
    readonly alarms?: Reason;
  };
  /** Families of @expo-google-fonts. RevenueCat's paywall draws with its own copies in assets/fonts. */
  readonly font: {
    readonly family: string;
    readonly code?: string;
    readonly paywallStyles?: readonly string[];
  };
  readonly iconBackground: string;
  readonly darkSplash: string;
  /** What only this app tells iOS. */
  readonly infoPlist?: Readonly<Record<string, unknown>>;
  /** What the app is allowed beyond its App Group. */
  readonly entitlements?: Readonly<Record<string, unknown>>;
  /** What only this app uses. */
  readonly plugins?: (string | [string, unknown])[];
}

const weights = ["400Regular", "500Medium", "600SemiBold", "700Bold"];

export function googleIosUrlScheme(iosClientId: string | undefined) {
  const id = iosClientId?.trim().replace(".apps.googleusercontent.com", "");
  return `com.googleusercontent.apps.${id || "not-configured"}`;
}

export function phoneAppConfig({
  mobile,
  name,
  alternativeAppNames,
  slug,
  version,
  scheme,
  bundleId,
  appGroup,
  projectId,
  appStoreId,
  nativeSignIn = false,
  siteServices,
  sites = [`${slug}.fabiofiorita.com`, `dev.${slug}.fabiofiorita.com`],
  reasons = {},
  font,
  iconBackground,
  darkSplash,
  infoPlist,
  entitlements,
  plugins = [],
}: PhoneAppSettings) {
  const backgrounds = backgroundColors(
    mobileTokens(readFileSync(new URL("src/ui/theme.css", mobile), "utf8")),
    "src/ui/theme.css",
  );
  const fontFile = (family: string, weight: string) =>
    `node_modules/@expo-google-fonts/${family.toLowerCase().replaceAll(" ", "-")}/${weight}/${family.replaceAll(" ", "")}_${weight}.ttf`;
  const families = font.code ? [font.family, font.code] : [font.family];
  const inPortuguese = {
    NSMicrophoneUsageDescription: reasons.microphone,
    NSSpeechRecognitionUsageDescription: reasons.speech,
    NSPhotoLibraryUsageDescription: reasons.photos,
    NSCameraUsageDescription: reasons.camera,
  };
  return {
    name,
    slug,
    owner: "fabiofiorita",
    version,
    scheme,
    platforms: ["ios" as const, "android" as const],
    userInterfaceStyle: "automatic" as const,
    icon: "./assets/icon.png",
    backgroundColor: backgrounds.light,
    ios: {
      bundleIdentifier: bundleId,
      appleTeamId: "9QH8M89WF9",
      infoPlist: {
        CFBundleAllowMixedLocalizations: true,
        ...(alternativeAppNames && {
          INAlternativeAppNames: alternativeAppNames.map((heard) => ({
            INAlternativeAppName: heard,
          })),
        }),
        ...(reasons.alarms && { NSAlarmKitUsageDescription: reasons.alarms.en }),
        ...infoPlist,
      },
      ...(appStoreId && { appStoreUrl: `https://apps.apple.com/app/id${appStoreId}` }),
      deploymentTarget: "27.0",
      supportsTablet: true,
      ...(siteServices && {
        associatedDomains: siteServices.flatMap((service) =>
          sites.map((site) => `${service}:${site}`),
        ),
      }),
      config: { usesNonExemptEncryption: false },
      entitlements: {
        ...(appGroup && { "com.apple.security.application-groups": [appGroup] }),
        ...entitlements,
      },
    },
    android: {
      package: bundleId,
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-foreground.png",
        monochromeImage: "./assets/adaptive-foreground.png",
        backgroundColor: iconBackground,
      },
    },
    plugins: [
      "expo-router",
      ["expo-localization", { supportedLocales: { ios: ["en", "pt-BR"] } }],
      "expo-secure-store",
      "expo-dev-client",
      ...(appGroup ? ["@bacons/apple-targets"] : []),
      ...(nativeSignIn
        ? [
            "expo-apple-authentication",
            [
              "@react-native-google-signin/google-signin",
              { iosUrlScheme: googleIosUrlScheme(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID) },
            ],
          ]
        : []),
      ...plugins,
      ...(reasons.photos
        ? [
            [
              "expo-image-picker",
              {
                photosPermission: reasons.photos.en,
                cameraPermission: reasons.camera?.en,
                // `false` here would take the microphone away from dictation on both phones.
                microphonePermission: reasons.microphone?.en,
              },
            ],
          ]
        : []),
      ...(reasons.microphone && reasons.speech
        ? [
            [
              "expo-speech-recognition",
              {
                microphonePermission: reasons.microphone.en,
                speechRecognitionPermission: reasons.speech.en,
              },
            ],
          ]
        : []),
      [
        "expo-font",
        {
          android: {
            fonts: [
              ...families.map((family) => ({
                fontFamily: family,
                fontDefinitions: weights.map((weight) => ({
                  path: fontFile(family, weight),
                  weight: Number(weight.slice(0, 3)),
                })),
              })),
              ...(font.paywallStyles ?? []).map(
                (style) => `./assets/fonts/${font.family}-${style}.ttf`,
              ),
            ],
          },
          ios: {
            fonts: families.flatMap((family) => weights.map((weight) => fontFile(family, weight))),
          },
        },
      ],
      [
        "expo-splash-screen",
        {
          image: "./assets/splash.png",
          imageWidth: 160,
          resizeMode: "contain",
          backgroundColor: backgrounds.light,
          dark: { image: darkSplash, backgroundColor: backgrounds.dark },
        },
      ],
    ] as (string | [string, unknown])[],
    locales: {
      "pt-BR": {
        ios: {
          ...Object.fromEntries(
            Object.entries(inPortuguese).flatMap(([key, reason]) =>
              reason ? [[key, reason["pt-BR"]]] : [],
            ),
          ),
          NSFaceIDUsageDescription: `Permita que o ${name} use o Face ID.`,
          ...(reasons.alarms && { NSAlarmKitUsageDescription: reasons.alarms["pt-BR"] }),
          NSLocalNetworkUsageDescription:
            "O Expo Dev Launcher usa a rede local para encontrar os servidores de desenvolvimento no seu computador.",
        },
      },
    },
    experiments: { typedRoutes: true, reactCompiler: true },
    ...(projectId && {
      runtimeVersion: { policy: "fingerprint" as const },
      updates: { url: `https://u.expo.dev/${projectId}` },
      extra: { eas: { projectId } },
    }),
  };
}

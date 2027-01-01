import type { PhoneApp } from "./eas-profile.ts";

export interface AppleAppId {
  readonly bundleIdentifier: string;
  readonly capabilities: Readonly<Record<string, Capability>>;
  readonly extensions: readonly AppleExtension[];
}

export interface DeclaredCapability {
  readonly declares: Readonly<Record<string, unknown>>;
  readonly profiles?: readonly string[];
  readonly reason?: string;
}

export interface UndeclaredCapability {
  readonly identifiers?: readonly string[];
  readonly entitlements: readonly string[];
  readonly reason: string;
}

export type Capability = DeclaredCapability | UndeclaredCapability;

export interface AppleExtension {
  readonly bundleIdentifier: string;
  readonly capabilities: readonly string[];
  readonly reason: string;
}

function declaresIn(capability: DeclaredCapability, profile: string | undefined) {
  return (
    capability.profiles === undefined ||
    (profile !== undefined && capability.profiles.includes(profile))
  );
}

export function declaredEntitlements(appId: AppleAppId, profile?: string): Record<string, unknown> {
  return Object.assign(
    {},
    ...Object.values(appId.capabilities).map((capability) =>
      "declares" in capability && declaresIn(capability, profile) ? capability.declares : {},
    ),
  ) as Record<string, unknown>;
}

const iCloudEntitlements = [
  "com.apple.developer.icloud-container-identifiers",
  "com.apple.developer.icloud-container-environment",
  "com.apple.developer.icloud-services",
  "com.apple.developer.ubiquity-container-identifiers",
  "com.apple.developer.ubiquity-kvstore-identifier",
];

const iCloudReason =
  "The old Swift app kept its data in this iCloud container. The new app keeps data on its own server and never declares iCloud; the container stays on the App ID, managed by hand.";

const inAppPurchase: UndeclaredCapability = {
  entitlements: [],
  reason:
    "Purchases go through RevenueCat and the App Store with no entitlement to declare; Apple turns it on for every App ID.",
};

const tastikCapabilities = {
  APPLE_ID_AUTH: { declares: { "com.apple.developer.applesignin": ["Default"] } },
  ASSOCIATED_DOMAINS: {
    declares: {
      "com.apple.developer.associated-domains": [
        "webcredentials:tastik.fabiofiorita.com",
        "webcredentials:preview.tastik.fabiofiorita.com",
        "applinks:tastik.fabiofiorita.com",
        "applinks:preview.tastik.fabiofiorita.com",
      ],
    },
  },
  IN_APP_PURCHASE: inAppPurchase,
};

const capshugCapabilities = {
  APPLE_ID_AUTH: { declares: { "com.apple.developer.applesignin": ["Default"] } },
  ASSOCIATED_DOMAINS: {
    declares: {
      "com.apple.developer.associated-domains": [
        "webcredentials:capshug.fabiofiorita.com",
        "webcredentials:preview.capshug.fabiofiorita.com",
      ],
    },
  },
  IN_APP_PURCHASE: inAppPurchase,
  PUSH_NOTIFICATIONS: { declares: { "aps-environment": "development" } },
  USERNOTIFICATIONS_TIMESENSITIVE: {
    declares: { "com.apple.developer.usernotifications.time-sensitive": true },
  },
};

const porcelainCapabilities = {
  APPLE_ID_AUTH: { declares: { "com.apple.developer.applesignin": ["Default"] } },
  ASSOCIATED_DOMAINS: {
    declares: {
      "com.apple.developer.associated-domains": [
        "applinks:porcelain.fabiofiorita.com",
        "applinks:preview.porcelain.fabiofiorita.com",
      ],
    },
  },
  IN_APP_PURCHASE: inAppPurchase,
  PUSH_NOTIFICATIONS: { declares: { "aps-environment": "development" } },
};

export const appleAppIds: Record<PhoneApp, AppleAppId> = {
  tastik: {
    bundleIdentifier: "com.fabiofiorita.Tastik",
    capabilities: {
      ...tastikCapabilities,
      APP_GROUPS: {
        declares: { "com.apple.security.application-groups": ["group.com.fabiofiorita.tastik"] },
      },
      ICLOUD: {
        identifiers: ["iCloud.FabioFiorita.TastikCloudContainer"],
        entitlements: iCloudEntitlements,
        reason: iCloudReason,
      },
      PUSH_NOTIFICATIONS: {
        entitlements: ["aps-environment"],
        reason: "Tastik sends no pushes yet. Declare it with the feature that sends them.",
      },
    },
    extensions: [
      {
        bundleIdentifier: "com.fabiofiorita.Tastik.TastikWidgets",
        capabilities: ["APP_GROUPS", "IN_APP_PURCHASE"],
        reason:
          "The Tastik List widget, built from apps/tastik/mobile/targets/widget under the old widget extension's ID so a widget already on a Home Screen can stay. It reads the app's App Group, and the account's session through that group's keychain.",
      },
      {
        bundleIdentifier: "com.fabiofiorita.Tastik.TastikWidget",
        capabilities: ["APP_GROUPS", "IN_APP_PURCHASE"],
        reason: "An earlier widget extension of the old Swift app. No build targets it.",
      },
    ],
  },
  capshug: {
    bundleIdentifier: "com.fabiofiorita.meuMedicamento",
    capabilities: {
      ...capshugCapabilities,
      APP_GROUPS: {
        declares: {
          "com.apple.security.application-groups": ["group.com.fabiofiorita.meumedicamento"],
        },
      },
      CRITICAL_ALERTS: {
        declares: { "com.apple.developer.usernotifications.critical-alerts": true },
        profiles: ["production"],
        reason:
          "A Critical medicine's reminder sounds through silent mode and Focus only in the build that goes to TestFlight and the App Store, where the owner tests it; eas.json turns it on there with EXPO_PUBLIC_CAPSHUG_CRITICAL_ALERTS, and the Preview and local builds leave it off.",
      },
      ICLOUD: {
        identifiers: ["iCloud.Fabiofiorita.meuMedicamentoCloudKit"],
        entitlements: iCloudEntitlements,
        reason: iCloudReason,
      },
    },
    extensions: [
      {
        bundleIdentifier: "com.fabiofiorita.meuMedicamento.meuMedicamentoWidgets",
        capabilities: ["APP_GROUPS", "IN_APP_PURCHASE"],
        reason:
          "The Next medicine widget, built from apps/capshug/mobile/targets/widget under the old widget extension's ID so a widget already on a Home Screen can stay. It reads the app's App Group, and the account's session through that group's keychain.",
      },
    ],
  },
  porcelain: {
    bundleIdentifier: "com.fabiofiorita.porcelain",
    capabilities: porcelainCapabilities,
    extensions: [],
  },
};

const porcelainPreview: AppleAppId = {
  bundleIdentifier: "com.fabiofiorita.porcelain.preview",
  capabilities: porcelainCapabilities,
  extensions: [],
};

const tastikPreview: AppleAppId = {
  bundleIdentifier: "com.fabiofiorita.tastik.preview",
  capabilities: {
    ...tastikCapabilities,
    APP_GROUPS: {
      declares: {
        "com.apple.security.application-groups": ["group.com.fabiofiorita.tastik.preview"],
      },
    },
  },
  extensions: [
    {
      bundleIdentifier: "com.fabiofiorita.tastik.preview.TastikWidgets",
      capabilities: ["APP_GROUPS", "IN_APP_PURCHASE"],
      reason: "Its widget shares only the Preview app's lists and session.",
    },
  ],
};

const capshugPreview: AppleAppId = {
  bundleIdentifier: "com.fabiofiorita.capshug.preview",
  capabilities: {
    ...capshugCapabilities,
    APP_GROUPS: {
      declares: {
        "com.apple.security.application-groups": ["group.com.fabiofiorita.capshug.preview"],
      },
    },
  },
  extensions: [
    {
      bundleIdentifier: "com.fabiofiorita.capshug.preview.meuMedicamentoWidgets",
      capabilities: ["APP_GROUPS", "IN_APP_PURCHASE"],
      reason: "Its widgets share only the Preview app's medicines and session.",
    },
  ],
};

const previewAppIds: Record<PhoneApp, AppleAppId> = {
  tastik: tastikPreview,
  capshug: capshugPreview,
  porcelain: porcelainPreview,
};

export function appleAppIdFor(app: PhoneApp, profile: string) {
  return (profile === "preview" ? previewAppIds : appleAppIds)[app];
}

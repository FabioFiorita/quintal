import type { PhoneApp } from "./eas-profile.ts";

/**
 * Capabilities relevant to signing each phone app, by App Store Connect's capability type, and
 * which of them the iOS builds declare. Read from App Store Connect on 2026-12-07; read it again
 * with `secret appstore -- asc bundle-ids list --include bundleIdCapabilities`.
 *
 * iOS builds and credentials run with EAS capability sync off (tooling/release/build.ts and
 * credentials.ts), so nothing changes an App ID except the owner, by hand.
 * `tooling/checks/ios-entitlements.ts` fails when the entitlements a build resolves differ from
 * what the declared capabilities list.
 */
export interface AppleAppId {
  readonly bundleIdentifier: string;
  readonly capabilities: Readonly<Record<string, Capability>>;
  /** Other App IDs under this one, such as the old app's widget extensions. */
  readonly extensions: readonly AppleExtension[];
}

/** A capability the builds declare, with its entitlements as `expo config --type introspect` resolves them. */
export interface DeclaredCapability {
  readonly declares: Readonly<Record<string, unknown>>;
  /** The eas.json build profiles that declare it, when not every build does; the others must leave it off. */
  readonly profiles?: readonly string[];
  /** Why the other profiles leave it off. */
  readonly reason?: string;
}

/** A capability the App ID holds that the builds deliberately don't declare. */
export interface UndeclaredCapability {
  readonly identifiers?: readonly string[];
  /** The entitlement keys that would declare it. A build that declares one fails the check. */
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

/** What a build of `profile` declares; with no profile, what every build declares. */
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
        "webcredentials:dev.tastik.fabiofiorita.com",
        "applinks:tastik.fabiofiorita.com",
        "applinks:dev.tastik.fabiofiorita.com",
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
        "webcredentials:dev.capshug.fabiofiorita.com",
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
          "A Critical medicine's reminder sounds through silent mode and Focus only in the build that goes to TestFlight and the App Store, where the owner tests it; eas.json turns it on there with EXPO_PUBLIC_CAPSHUG_CRITICAL_ALERTS, and the Dev and local builds leave it off.",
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
    capabilities: {
      ...porcelainCapabilities,
      ASSOCIATED_DOMAINS: {
        declares: {
          "com.apple.developer.associated-domains": ["applinks:porcelain.fabiofiorita.com"],
        },
      },
    },
    extensions: [],
  },
};

// The first Porcelain is on the App Store, so Porcelain Dev installs beside it.
const porcelainDev: AppleAppId = {
  bundleIdentifier: "com.fabiofiorita.porcelain.dev",
  capabilities: {
    ...porcelainCapabilities,
    ASSOCIATED_DOMAINS: {
      declares: {
        "com.apple.developer.associated-domains": ["applinks:dev.porcelain.fabiofiorita.com"],
      },
    },
  },
  extensions: [],
};

// Tastik Dev shares neither the App Group nor the old iCloud container with the store's app.
const tastikDev: AppleAppId = {
  bundleIdentifier: "com.fabiofiorita.tastik.dev",
  capabilities: {
    ...tastikCapabilities,
    APP_GROUPS: {
      declares: {
        "com.apple.security.application-groups": ["group.com.fabiofiorita.tastik.dev"],
      },
    },
  },
  extensions: [
    {
      bundleIdentifier: "com.fabiofiorita.tastik.dev.TastikWidgets",
      capabilities: ["APP_GROUPS", "IN_APP_PURCHASE"],
      reason: "Its widget shares only the Dev app's lists and session.",
    },
  ],
};

// Capshug Dev needs its own App Group and Time Sensitive Notifications
// enabled by the owner before signing. It has no legacy iCloud container or Critical Alerts.
const capshugDev: AppleAppId = {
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
      reason: "Its widgets share only the Dev app's medicines and session.",
    },
  ],
};

const devAppIds: Record<PhoneApp, AppleAppId> = {
  tastik: tastikDev,
  capshug: capshugDev,
  porcelain: porcelainDev,
};

export function appleAppIdFor(app: PhoneApp, profile: string) {
  return (profile === "development" ? devAppIds : appleAppIds)[app];
}

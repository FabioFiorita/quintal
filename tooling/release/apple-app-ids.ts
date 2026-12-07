import type { PhoneApp } from "./eas-profile.ts";

/**
 * What each phone app's App ID holds in the Apple Developer portal, and what its iOS builds
 * declare. iOS builds run with EAS capability sync off (tooling/release/build.ts), so nothing
 * changes an App ID except the owner, by hand. `tooling/checks/ios-entitlements.ts` fails when the
 * entitlements a build resolves differ from `declares`.
 */
export interface AppleAppId {
  readonly bundleIdentifier: string;
  /** Every iOS entitlement the builds declare, as `expo config --type introspect` resolves it. */
  readonly declares: Readonly<Record<string, unknown>>;
  /**
   * Capabilities the builds declare that the owner's record of the App ID doesn't list yet. With
   * sync off nothing turns them on, so `pnpm build:ios` refuses to start until the owner has
   * enabled them on the App ID and removed them from here.
   */
  readonly missingFromAppId: readonly MissingCapability[];
  /** Capabilities the App ID holds that the builds deliberately don't declare. */
  readonly holdsUndeclared: readonly HeldCapability[];
}

export interface MissingCapability {
  readonly capability: string;
  readonly entitlement: string;
}

export interface HeldCapability {
  readonly capability: string;
  readonly identifiers?: readonly string[];
  /** The entitlement keys that would declare it. A build that declares one fails the check. */
  readonly entitlements: readonly string[];
  readonly reason: string;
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

const privateCloudCompute: HeldCapability = {
  capability: "Private Cloud Compute",
  entitlements: [],
  reason:
    "No feature uses it yet. It isn't in Expo's capability list, so no build turns it on or off.",
};

export const appleAppIds: Record<PhoneApp, AppleAppId> = {
  tastik: {
    bundleIdentifier: "com.fabiofiorita.Tastik",
    declares: {
      "com.apple.security.application-groups": ["group.com.fabiofiorita.tastik"],
      "com.apple.developer.associated-domains": [
        "webcredentials:tastik.fabiofiorita.com",
        "webcredentials:dev.tastik.fabiofiorita.com",
      ],
      "com.apple.developer.applesignin": ["Default"],
    },
    missingFromAppId: [],
    holdsUndeclared: [
      {
        capability: "iCloud",
        identifiers: ["iCloud.FabioFiorita.TastikCloudContainer"],
        entitlements: iCloudEntitlements,
        reason: iCloudReason,
      },
      {
        capability: "Push Notifications",
        entitlements: ["aps-environment"],
        reason: "Tastik sends no pushes yet. Declare it with the feature that sends them.",
      },
      privateCloudCompute,
    ],
  },
  capshug: {
    bundleIdentifier: "com.fabiofiorita.meuMedicamento",
    declares: {
      "com.apple.security.application-groups": ["group.com.fabiofiorita.meumedicamento"],
      "com.apple.developer.associated-domains": [
        "webcredentials:capshug.fabiofiorita.com",
        "webcredentials:dev.capshug.fabiofiorita.com",
      ],
      "aps-environment": "development",
      "com.apple.developer.applesignin": ["Default"],
    },
    missingFromAppId: [
      { capability: "Sign in with Apple", entitlement: "com.apple.developer.applesignin" },
      { capability: "Associated Domains", entitlement: "com.apple.developer.associated-domains" },
    ],
    holdsUndeclared: [
      {
        capability: "iCloud",
        identifiers: ["iCloud.Fabiofiorita.meuMedicamentoCloudKit"],
        entitlements: iCloudEntitlements,
        reason: iCloudReason,
      },
      {
        capability: "Critical Alerts",
        entitlements: ["com.apple.developer.usernotifications.critical-alerts"],
        reason: "Declare it with the dose reminders that use it; the preview build leaves it off.",
      },
      {
        capability: "Time Sensitive Notifications",
        entitlements: ["com.apple.developer.usernotifications.time-sensitive"],
        reason: "Declare it with the dose reminders that use it.",
      },
      privateCloudCompute,
    ],
  },
};

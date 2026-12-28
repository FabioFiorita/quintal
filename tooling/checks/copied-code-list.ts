export interface AllowedPair {
  files: readonly [string, string];
  /** Lines of the pair's first file, in alphabetical order, that are also in the second. */
  lines: number;
  reason: string;
}

/**
 * Files that share code on purpose: each one binds its product to shared code,
 * so there is nothing left to move. Keep this short.
 */
export const copiesWithAReason: readonly AllowedPair[] = [
  {
    files: [
      "apps/capshug/mobile/src/integrations/startup.ts",
      "apps/tastik/mobile/src/integrations/startup.ts",
    ],
    lines: 27,
    reason: "Expo fills in an EXPO_PUBLIC_ value only where an app writes its whole name.",
  },
  {
    files: [
      "apps/capshug/mobile/src/features/settings/screen.tsx",
      "apps/tastik/mobile/src/features/settings/screen.tsx",
    ],
    lines: 15,
    reason: "Passes each product's rows and sections to the shared Settings page.",
  },
  {
    files: ["apps/capshug/i18n/src/index.ts", "apps/tastik/i18n/src/index.ts"],
    lines: 16,
    reason: "Types i18next with each product's own keys.",
  },
  {
    files: [
      "apps/capshug/site/src/features/home/landing.ts",
      "apps/tastik/site/src/features/home/landing.ts",
    ],
    lines: 44,
    reason:
      "Passes each product's prices, wording and store links to @quintal/landing's home page.",
  },
  {
    files: [
      "apps/capshug/site/src/features/for-assistants/structured-data.ts",
      "apps/tastik/site/src/features/for-assistants/structured-data.ts",
    ],
    lines: 13,
    reason: "Passes each product's facts to @quintal/landing's structured data.",
  },
  {
    files: ["apps/capshug/site/src/pages/[page].md.ts", "apps/tastik/site/src/pages/[page].md.ts"],
    lines: 4,
    reason: "Astro makes a page only from a file in each site's own pages folder.",
  },
  {
    files: [
      "apps/capshug/site/src/pages/[page].md.ts",
      "apps/porcelain/site/src/pages/[page].md.ts",
    ],
    lines: 4,
    reason: "Astro makes a page only from a file in each site's own pages folder.",
  },
  {
    files: [
      "apps/porcelain/site/src/pages/[page].md.ts",
      "apps/tastik/site/src/pages/[page].md.ts",
    ],
    lines: 4,
    reason: "Astro makes a page only from a file in each site's own pages folder.",
  },
];

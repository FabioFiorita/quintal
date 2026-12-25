interface AllowedPair {
  files: readonly [string, string];
  /** Lines of the pair's first file, in alphabetical order, that are also in the second. */
  lines: number;
}

/**
 * Files that share code on purpose: each one binds its product to shared code,
 * so there is nothing left to move. Keep this short.
 */
export const copiesWithAReason: readonly (AllowedPair & { reason: string })[] = [
  {
    files: [
      "apps/capshug/mobile/src/features/sign-in/screen.tsx",
      "apps/tastik/mobile/src/features/sign-in/screen.tsx",
    ],
    lines: 102,
    reason: "Passes each product's hooks and wording to @quintal/auth/mobile's sign-in screens.",
  },
  {
    files: ["apps/capshug/i18n/src/index.ts", "apps/tastik/i18n/src/index.ts"],
    lines: 32,
    reason:
      "Types i18next with each product's own keys; only a product's i18n package imports i18next.",
  },
  {
    files: [
      "apps/capshug/mobile/src/features/unexpected-error/screen.tsx",
      "apps/tastik/mobile/src/features/unexpected-error/screen.tsx",
    ],
    lines: 13,
    reason:
      "Passes each product's error reporting and wording to @quintal/integrations/mobile's crash screen.",
  },
  {
    files: [
      "apps/capshug/site/src/features/home/landing.ts",
      "apps/tastik/site/src/features/home/landing.ts",
    ],
    lines: 42,
    reason:
      "Passes each product's prices, wording and store links to @quintal/landing's home page.",
  },
  {
    files: [
      "apps/capshug/site/src/features/for-assistants/structured-data.ts",
      "apps/tastik/site/src/features/for-assistants/structured-data.ts",
    ],
    lines: 14,
    reason: "Passes each product's facts to @quintal/landing's structured data.",
  },
  {
    files: ["apps/capshug/site/src/pages/[page].md.ts", "apps/tastik/site/src/pages/[page].md.ts"],
    lines: 4,
    reason: "Astro makes a page only from a file in each site's own pages folder.",
  },
];

/**
 * Copies that were here when the check arrived. Remove a pair by giving its code
 * one home. Never add one or raise its lines: the check asks for less as the copy shrinks.
 */
export const copiesToRemove: readonly AllowedPair[] = [
  { files: ["apps/tastik/site/src/ui/board.tsx", "apps/tastik/web/src/ui/board.tsx"], lines: 124 },
  {
    files: [
      "apps/tastik/site/src/ui/rolling-number.tsx",
      "apps/tastik/web/src/ui/rolling-number.tsx",
    ],
    lines: 30,
  },
  {
    files: ["apps/capshug/mobile/src/app/_layout.tsx", "apps/tastik/mobile/src/app/_layout.tsx"],
    lines: 211,
  },
  {
    files: [
      "apps/tastik/client/src/features/lists/items.ts",
      "apps/tastik/server/src/features/lists/items/records.pure.ts",
    ],
    lines: 77,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/edit-item/attachments.tsx",
      "apps/tastik/web/src/features/list/item-attachments.tsx",
    ],
    lines: 21,
  },
  {
    files: [
      "apps/capshug/server/src/features/accounts/email.ts",
      "apps/tastik/server/src/features/accounts/email.ts",
    ],
    lines: 29,
  },
  {
    files: ["apps/tastik/site/src/ui/stepper.tsx", "apps/tastik/web/src/ui/stepper.tsx"],
    lines: 44,
  },
  {
    files: [
      "apps/capshug/mobile/src/integrations/startup.ts",
      "apps/tastik/mobile/src/integrations/startup.ts",
    ],
    lines: 75,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/settings/app.ts",
      "apps/tastik/mobile/src/features/settings/app.ts",
    ],
    lines: 39,
  },
  { files: ["apps/capshug/server/src/app.ts", "apps/tastik/server/src/app.ts"], lines: 16 },
  {
    files: ["apps/capshug/i18n/src/legal.ts", "apps/tastik/site/src/features/legal/sections.ts"],
    lines: 29,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/edit-refill/screen.tsx",
      "apps/capshug/mobile/src/features/refill/screen.tsx",
    ],
    lines: 22,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/settings/screen.tsx",
      "apps/tastik/mobile/src/features/settings/screen.tsx",
    ],
    lines: 30,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/organize/screen.tsx",
      "apps/tastik/web/src/features/organize/dialog.tsx",
    ],
    lines: 31,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/medicines/wording.ts",
      "apps/capshug/server/src/features/reports/report-pdf.pure.ts",
    ],
    lines: 18,
  },
  {
    files: [
      "apps/capshug/server/src/features/achievements/store.ts",
      "apps/capshug/server/src/features/rhythm/store.ts",
    ],
    lines: 14,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/alarms/keep-current.ts",
      "packages/apple/src/mobile/keep-current.ts",
    ],
    lines: 13,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/import/screen.tsx",
      "apps/tastik/mobile/src/features/import/screen.tsx",
    ],
    lines: 33,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/sign-in/screen.tsx",
      "apps/capshug/mobile/src/features/sign-in/screen.tsx",
    ],
    lines: 13,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/sign-in/screen.tsx",
      "apps/tastik/mobile/src/features/sign-in/screen.tsx",
    ],
    lines: 13,
  },
  {
    files: [
      "apps/tastik/web/src/features/list/manual-rows.tsx",
      "apps/tastik/web/src/features/list/screen.tsx",
    ],
    lines: 13,
  },
  {
    files: ["apps/capshug/mobile/src/development.ts", "apps/tastik/mobile/src/development.ts"],
    lines: 35,
  },
  {
    files: [
      "apps/tastik/client/src/features/lists/items.ts",
      "apps/tastik/server/src/features/lists/items/store.ts",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/tastik/server/src/features/lists/items/records.pure.ts",
      "apps/tastik/server/src/features/lists/items/store.ts",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/list/rows.tsx",
      "apps/tastik/web/src/features/list/selection.tsx",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/list/stage-circle.tsx",
      "apps/tastik/web/src/features/list/stage-circle.tsx",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/list/stage-circle.tsx",
      "apps/tastik/site/src/features/try-a-list/stage-circle.tsx",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/new-list/list-chat.tsx",
      "apps/tastik/web/src/features/lists/list-chat.tsx",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/onboarding/scenes.tsx",
      "apps/tastik/web/src/features/onboarding/scenes.tsx",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/tastik/site/src/features/try-a-list/kanban.tsx",
      "apps/tastik/web/src/features/list/kanban-board.tsx",
    ],
    lines: 23,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/account/tab-header.tsx",
      "apps/tastik/mobile/src/features/account/button.tsx",
    ],
    lines: 11,
  },
  {
    files: [
      "apps/capshug/mobile/src/integrations/purchases/local.ts",
      "apps/tastik/mobile/src/integrations/purchases/local.ts",
    ],
    lines: 9,
  },
  { files: ["apps/capshug/server/src/worker.ts", "apps/tastik/server/src/worker.ts"], lines: 7 },
  { files: ["apps/capshug/i18n/src/prices.ts", "apps/tastik/i18n/src/prices.ts"], lines: 5 },
  {
    files: [
      "apps/capshug/mobile/src/features/medicines/wording.ts",
      "apps/capshug/site/src/features/packs/stock.ts",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/lists/item-value.ts",
      "apps/tastik/web/src/features/lists/list-chat.tsx",
    ],
    lines: 5,
  },
  {
    files: [
      "apps/tastik/server/src/features/assistants/secrets.ts",
      "apps/tastik/server/src/features/live/ticket.ts",
    ],
    lines: 5,
  },
  {
    files: [
      "apps/capshug/client/src/features/medicines/adapters/local-models.ts",
      "packages/ai/src/contracts/month.pure.ts",
    ],
    lines: 4,
  },
  { files: ["apps/capshug/i18n/src/site.ts", "apps/tastik/i18n/src/site.ts"], lines: 4 },
  {
    files: [
      "apps/capshug/mobile/src/features/onboarding/welcome-back.tsx",
      "apps/tastik/mobile/src/features/onboarding/welcome-back.tsx",
    ],
    lines: 53,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/dictation/field.tsx",
      "apps/tastik/web/src/features/dictation/field.tsx",
    ],
    lines: 53,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/rhythm-chapter/screen.tsx",
      "apps/capshug/mobile/src/features/rhythm-month/screen.tsx",
    ],
    lines: 27,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/paywall/screen.tsx",
      "apps/tastik/mobile/src/features/paywall/screen.tsx",
    ],
    lines: 26,
  },
  { files: ["apps/capshug/mobile/src/server.ts", "apps/tastik/mobile/src/server.ts"], lines: 22 },
  {
    files: [
      "apps/capshug/mobile/src/integrations/analytics/events.ts",
      "apps/tastik/mobile/src/integrations/analytics/events.ts",
    ],
    lines: 19,
  },
  {
    files: [
      "apps/capshug/mobile/src/integrations/analytics/events.ts",
      "apps/tastik/web/src/integrations/analytics/events.ts",
    ],
    lines: 19,
  },
  {
    files: [
      "apps/tastik/mobile/src/integrations/analytics/events.ts",
      "apps/tastik/web/src/integrations/analytics/events.ts",
    ],
    lines: 18,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/account/product.ts",
      "apps/tastik/mobile/src/features/account/product.ts",
    ],
    lines: 14,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/onboarding/screen.tsx",
      "apps/tastik/mobile/src/features/onboarding/account.tsx",
    ],
    lines: 13,
  },
  {
    files: [
      "packages/onboarding/src/mobile/onboarding-flow.tsx",
      "packages/onboarding/src/web/onboarding-flow.tsx",
    ],
    lines: 13,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/update-required/screen.tsx",
      "apps/tastik/mobile/src/features/update-required/screen.tsx",
    ],
    lines: 13,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/edit-dose/screen.tsx",
      "apps/capshug/mobile/src/features/history/screen.tsx",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/edit-dose/screen.tsx",
      "apps/capshug/mobile/src/features/took-it/screen.tsx",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/history/screen.tsx",
      "apps/capshug/mobile/src/features/took-it/screen.tsx",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/edit-refill/screen.tsx",
      "apps/capshug/mobile/src/features/people/screen.tsx",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/paywall/manage-subscription.ts",
      "apps/tastik/mobile/src/features/paywall/manage-subscription.ts",
    ],
    lines: 12,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/list/list-menu.tsx",
      "apps/tastik/web/src/features/list/list-actions.tsx",
    ],
    lines: 11,
  },
  {
    files: [
      "apps/tastik/site/src/ui/step-circle.tsx",
      "apps/tastik/web/src/features/list/stage-circle.tsx",
    ],
    lines: 11,
  },
  {
    files: [
      "packages/import/src/mobile/import-screen.tsx",
      "packages/import/src/mobile/welcome-back.tsx",
    ],
    lines: 10,
  },
  {
    files: [
      "apps/capshug/mobile/src/ui/number-field.tsx",
      "apps/tastik/mobile/src/ui/number-field.tsx",
    ],
    lines: 10,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/edit-dose/screen.tsx",
      "apps/capshug/mobile/src/features/today/screen.tsx",
    ],
    lines: 8,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/history/screen.tsx",
      "apps/capshug/mobile/src/features/today/screen.tsx",
    ],
    lines: 8,
  },
  {
    files: [
      "apps/capshug/mobile/src/features/today/screen.tsx",
      "apps/capshug/mobile/src/features/took-it/screen.tsx",
    ],
    lines: 8,
  },
  {
    files: [
      "apps/capshug/client/src/features/medicines/adapters/local.ts",
      "apps/tastik/client/src/features/lists/adapters/local.ts",
    ],
    lines: 8,
  },
  {
    files: [
      "apps/capshug/mobile/src/integrations/review/prompt.ts",
      "apps/tastik/mobile/src/integrations/review/prompt.ts",
    ],
    lines: 7,
  },
  {
    files: [
      "apps/tastik/client/src/features/lists/items.ts",
      "apps/tastik/server/src/features/lists/items/domain.ts",
    ],
    lines: 7,
  },
  {
    files: [
      "packages/auth/src/client/adapters/http.ts",
      "packages/auth/src/client/adapters/local.ts",
    ],
    lines: 7,
  },
  {
    files: [
      "packages/auth/src/client/adapters/local.ts",
      "packages/auth/src/client/adapters/local.ts",
    ],
    lines: 6,
  },
  {
    files: [
      "apps/capshug/server/src/integrations/d1/store.ts",
      "apps/capshug/server/src/integrations/push/expo.ts",
    ],
    lines: 5,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/lists/problems.ts",
      "apps/tastik/web/src/features/saving.ts",
    ],
    lines: 5,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/sharing/invitations.tsx",
      "apps/tastik/web/src/features/sharing/invitations.tsx",
    ],
    lines: 5,
  },
  {
    files: [
      "packages/subscriptions/src/server/routes/get-subscription-management.ts",
      "packages/subscriptions/src/server/routes/get-subscription.ts",
    ],
    lines: 5,
  },
  {
    files: [
      "apps/capshug/server/src/features/medicines/occurrences.pure.ts",
      "apps/capshug/site/src/features/try-a-schedule/schedule.ts",
    ],
    lines: 4,
  },
  {
    files: [
      "packages/auth/src/client/adapters/http.ts",
      "packages/auth/src/client/adapters/http.ts",
    ],
    lines: 4,
  },
  {
    files: [
      "apps/capshug/server/src/features/reminders/messages.ts",
      "apps/capshug/server/src/features/reports/report-pdf.pure.ts",
    ],
    lines: 4,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/onboarding/starter-list.tsx",
      "apps/tastik/web/src/features/onboarding/starter-list.tsx",
    ],
    lines: 3,
  },
  {
    files: [
      "apps/tastik/mobile/src/features/list/rows.tsx",
      "apps/tastik/web/src/features/list/item-row.tsx",
    ],
    lines: 2,
  },
];

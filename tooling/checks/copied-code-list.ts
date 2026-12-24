/**
 * Files that share code on purpose: each one binds its product to shared code,
 * so there is nothing left to move. Keep this short.
 */
export const copiesWithAReason: readonly {
  files: readonly [string, string];
  reason: string;
}[] = [
  {
    files: [
      "apps/capshug/mobile/src/features/sign-in/screen.tsx",
      "apps/tastik/mobile/src/features/sign-in/screen.tsx",
    ],
    reason: "Passes each product's hooks and wording to @quintal/auth/mobile's sign-in screens.",
  },
  {
    files: ["apps/capshug/i18n/src/index.ts", "apps/tastik/i18n/src/index.ts"],
    reason:
      "Types i18next with each product's own keys; only a product's i18n package imports i18next.",
  },
  {
    files: [
      "apps/capshug/mobile/src/features/unexpected-error/screen.tsx",
      "apps/tastik/mobile/src/features/unexpected-error/screen.tsx",
    ],
    reason:
      "Passes each product's error reporting and wording to @quintal/integrations/mobile's crash screen.",
  },
];

/**
 * Copies that were here when the check arrived. Remove a pair by giving its code
 * one home. Never add one: the check asks for the pair's removal once it's gone.
 */
export const copiesToRemove: readonly { files: readonly [string, string] }[] = [
  { files: ["apps/tastik/site/src/ui/board.tsx", "apps/tastik/web/src/ui/board.tsx"] },
  {
    files: [
      "apps/tastik/site/src/ui/rolling-number.tsx",
      "apps/tastik/web/src/ui/rolling-number.tsx",
    ],
  },
  { files: ["apps/capshug/mobile/src/app/_layout.tsx", "apps/tastik/mobile/src/app/_layout.tsx"] },
  {
    files: [
      "apps/tastik/client/src/features/lists/items.ts",
      "apps/tastik/server/src/features/lists/items/records.pure.ts",
    ],
  },
  {
    files: [
      "apps/tastik/mobile/src/features/edit-item/attachments.tsx",
      "apps/tastik/web/src/features/list/item-attachments.tsx",
    ],
  },
  {
    files: [
      "apps/capshug/server/src/features/accounts/email.ts",
      "apps/tastik/server/src/features/accounts/email.ts",
    ],
  },
  { files: ["apps/tastik/site/src/ui/stepper.tsx", "apps/tastik/web/src/ui/stepper.tsx"] },
  {
    files: [
      "apps/capshug/mobile/src/integrations/startup.ts",
      "apps/tastik/mobile/src/integrations/startup.ts",
    ],
  },
  {
    files: [
      "apps/capshug/mobile/src/features/settings/app.ts",
      "apps/tastik/mobile/src/features/settings/app.ts",
    ],
  },
  {
    files: [
      "apps/capshug/contracts/src/imports/schemas.ts",
      "apps/capshug/server/src/features/imports/domain.ts",
    ],
  },
  { files: ["apps/capshug/server/src/app.ts", "apps/tastik/server/src/app.ts"] },
  { files: ["apps/capshug/i18n/src/legal.ts", "apps/tastik/site/src/features/legal/sections.ts"] },
  {
    files: [
      "apps/capshug/mobile/src/features/edit-refill/screen.tsx",
      "apps/capshug/mobile/src/features/refill/screen.tsx",
    ],
  },
  {
    files: [
      "apps/capshug/mobile/src/features/settings/screen.tsx",
      "apps/tastik/mobile/src/features/settings/screen.tsx",
    ],
  },
  {
    files: [
      "apps/tastik/mobile/src/features/organize/screen.tsx",
      "apps/tastik/web/src/features/organize/dialog.tsx",
    ],
  },
  {
    files: [
      "apps/capshug/mobile/src/features/medicines/wording.ts",
      "apps/capshug/server/src/features/reports/report-pdf.pure.ts",
    ],
  },
  {
    files: [
      "apps/capshug/server/src/features/achievements/store.ts",
      "apps/capshug/server/src/features/rhythm/store.ts",
    ],
  },
  {
    files: [
      "apps/capshug/mobile/src/features/alarms/keep-current.ts",
      "packages/apple/src/mobile/keep-current.ts",
    ],
  },
  {
    files: [
      "apps/capshug/mobile/src/features/import/screen.tsx",
      "apps/tastik/mobile/src/features/import/screen.tsx",
    ],
  },
  {
    files: [
      "apps/capshug/mobile/src/features/sign-in/screen.tsx",
      "apps/capshug/mobile/src/features/sign-in/screen.tsx",
    ],
  },
  {
    files: [
      "apps/tastik/mobile/src/features/sign-in/screen.tsx",
      "apps/tastik/mobile/src/features/sign-in/screen.tsx",
    ],
  },
  {
    files: [
      "apps/tastik/web/src/features/list/manual-rows.tsx",
      "apps/tastik/web/src/features/list/screen.tsx",
    ],
  },
  { files: ["apps/capshug/mobile/src/development.ts", "apps/tastik/mobile/src/development.ts"] },
  {
    files: [
      "apps/tastik/client/src/features/lists/items.ts",
      "apps/tastik/server/src/features/lists/items/store.ts",
    ],
  },
  {
    files: [
      "apps/tastik/server/src/features/lists/items/records.pure.ts",
      "apps/tastik/server/src/features/lists/items/store.ts",
    ],
  },
  {
    files: [
      "apps/tastik/mobile/src/features/list/rows.tsx",
      "apps/tastik/web/src/features/list/selection.tsx",
    ],
  },
  {
    files: [
      "apps/tastik/mobile/src/features/list/stage-circle.tsx",
      "apps/tastik/web/src/features/list/stage-circle.tsx",
    ],
  },
  {
    files: [
      "apps/tastik/mobile/src/features/list/stage-circle.tsx",
      "apps/tastik/site/src/features/try-a-list/stage-circle.tsx",
    ],
  },
  {
    files: [
      "apps/tastik/mobile/src/features/new-list/list-chat.tsx",
      "apps/tastik/web/src/features/lists/list-chat.tsx",
    ],
  },
  {
    files: [
      "apps/tastik/mobile/src/features/onboarding/scenes.tsx",
      "apps/tastik/web/src/features/onboarding/scenes.tsx",
    ],
  },
  {
    files: [
      "apps/tastik/site/src/features/try-a-list/kanban.tsx",
      "apps/tastik/web/src/features/list/kanban-board.tsx",
    ],
  },
  {
    files: [
      "apps/capshug/mobile/src/features/account/tab-header.tsx",
      "apps/tastik/mobile/src/features/account/button.tsx",
    ],
  },
  {
    files: [
      "apps/capshug/mobile/src/integrations/purchases/local.ts",
      "apps/tastik/mobile/src/integrations/purchases/local.ts",
    ],
  },
  { files: ["apps/capshug/server/src/worker.ts", "apps/tastik/server/src/worker.ts"] },
  { files: ["apps/capshug/i18n/src/prices.ts", "apps/tastik/i18n/src/prices.ts"] },
  {
    files: [
      "apps/capshug/mobile/src/features/medicines/wording.ts",
      "apps/capshug/site/src/features/packs/stock.ts",
    ],
  },
  {
    files: [
      "apps/tastik/mobile/src/features/lists/item-value.ts",
      "apps/tastik/web/src/features/lists/list-chat.tsx",
    ],
  },
  {
    files: [
      "apps/tastik/server/src/features/assistants/secrets.ts",
      "apps/tastik/server/src/features/live/ticket.ts",
    ],
  },
  {
    files: [
      "apps/capshug/client/src/features/medicines/adapters/local-models.ts",
      "packages/ai/src/contracts/month.pure.ts",
    ],
  },
  { files: ["apps/capshug/i18n/src/site.ts", "apps/tastik/i18n/src/site.ts"] },
];

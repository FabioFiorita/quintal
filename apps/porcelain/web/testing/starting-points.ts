import type { StartingPoints } from "@quintal/api/client/local";

type Topic = "seat" | "search" | "reminders" | "maps" | "legend";

export interface Ready {
  readonly answerId: string;
  readonly at: (topic: Topic, page: string) => string;
}

const review = "Review";
const code = "Code and Git";

export const startingPoints = {
  explainer: {
    group: review,
    label: "Explainer",
    look: "The builder's page with its slider, and the first claim's proof.",
    open: async ({ at }) => at("seat", "explainer"),
  },
  claims: {
    group: review,
    label: "Claims",
    look: "Two proven, a doubt, a stale one and one not checked, next to the cited lines.",
    open: async ({ at }) => at("seat", "claims?claim=seat-1"),
  },
  doubt: {
    group: review,
    label: "A doubt",
    look: "The doubt is open, with the reason and Reject first.",
    open: async ({ at }) => at("seat", "claims?claim=seat-3"),
  },
  stale: {
    group: review,
    label: "A stale claim",
    look: "The cited code changed after the check and the approval, so both are asked for again.",
    open: async ({ at }) => at("seat", "claims?claim=seat-4"),
  },
  settled: {
    group: review,
    label: "Everything proven",
    look: "A small change with a walkthrough, and nothing left to check.",
    open: async ({ at }) => at("search", "claims"),
  },
  videos: {
    group: review,
    label: "Before and after videos",
    look: "Two videos that play, pause and seek together.",
    open: async ({ at }) => at("seat", "evidence?evidence=slow-bank"),
  },
  pictures: {
    group: review,
    label: "Before and after pictures",
    look: "The message somebody reads when the bank is slow.",
    open: async ({ at }) => at("seat", "evidence?evidence=message"),
  },
  timing: {
    group: review,
    label: "Timing",
    look: "How much faster the tests are.",
    open: async ({ at }) => at("seat", "evidence?evidence=tests"),
  },
  changes: {
    group: code,
    label: "Changes",
    look: "The diff, grouped by claim.",
    open: async ({ at }) => at("seat", "changes?path=src/checkout/checkout.ts"),
  },
  files: {
    group: code,
    label: "Files",
    look: "The tree with the changed files marked, and a file that can be edited.",
    open: async ({ at }) => at("seat", "files?path=src/seats/hold.ts"),
  },
  history: {
    group: code,
    label: "History",
    look: "An answered question with its commits and lines, above the log.",
    open: async ({ at, answerId }) => at("seat", `history?answer=${answerId}`),
  },
  other_branch: {
    group: code,
    label: "On another branch",
    look: "Somebody switched the worktree, so the page says so and every Git action waits.",
    open: async ({ at }) => at("legend", "changes"),
  },
  new_topic: {
    group: "Empty",
    label: "A new topic",
    look: "No explainer, claims or evidence yet.",
    open: async ({ at }) => at("reminders", "explainer"),
  },
  synced: {
    group: "Projects",
    label: "A synced project",
    look: "The header says Synced, and the project says what is copied.",
    open: async ({ at }) => at("maps", "claims"),
  },
  pairing: {
    group: "Connection",
    label: "Pairing",
    look: "A browser the machine doesn't know yet.",
  },
} as const satisfies StartingPoints<Ready>;

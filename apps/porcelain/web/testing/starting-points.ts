import type { StartingPoints } from "@quintal/api/client/local";

type Topic = "seat" | "search" | "reminders" | "maps" | "legend" | "limit";

export interface Ready {
  readonly answerId: string;
  readonly projectId: string;
  readonly at: (topic: Topic, page: string) => string;
  readonly page: (path: string) => string;
  readonly organize: (order: "claims" | "related", supporting?: "hidden" | "shown") => void;
}

const review = "Review";
const code = "Code and Git";
const firstTime = "First time";

export const startingPoints = {
  onboarding_try: {
    group: firstTime,
    label: "Try a review",
    look: "A made-up change with one false claim to catch. It needs no machine.",
    open: async ({ page }) => page("/topics/sample/claims?claim=once"),
  },
  onboarding_repository: {
    group: firstTime,
    label: "Choose a repository",
    look: "The repositories on the machine that aren't projects yet, added as local only.",
    open: async ({ page }) => page("/welcome?step=repository"),
  },
  onboarding_question: {
    group: firstTime,
    label: "Ask a first question",
    look: "A project with no topic yet, and questions to start with.",
    open: async ({ page, projectId }) => page(`/welcome?step=question&project=${projectId}`),
  },
  settings: {
    group: "Settings",
    label: "Settings",
    look: "Projects, appearance, language, the machine and the account.",
    open: async ({ page }) => page("/settings"),
  },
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
    look: "The diff, grouped by claim, with a test and a README hidden.",
    open: async ({ at }) => at("seat", "changes?path=src/checkout/checkout.ts"),
  },
  not_grouped: {
    group: code,
    label: "Not grouped by change yet",
    look: "By change before anybody asked. Group changes makes the groups.",
    open: async ({ at, organize }) => {
      organize("related");
      return at("seat", "changes");
    },
  },
  by_change: {
    group: code,
    label: "By change",
    look: "Two changes. The shared limit comes first, 14 desks that call it are folded, and 4 supporting files are hidden.",
    open: async ({ at, organize }) => {
      organize("related");
      return at("limit", "changes?path=src/common/limit.ts");
    },
  },
  by_change_supporting: {
    group: code,
    label: "By change, with supporting files",
    look: "The same changes with their test, guide and workflow, then the one file no group explains.",
    open: async ({ at, organize }) => {
      organize("related", "shown");
      return at("limit", "changes?path=src/common/limit.ts");
    },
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

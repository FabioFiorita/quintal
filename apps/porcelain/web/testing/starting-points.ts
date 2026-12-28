import type { StartingPoints } from "@quintal/api/client/local";

type Topic = "seat" | "search" | "reminders" | "maps" | "legend" | "limit" | "screens" | "crossing";

export interface Ready {
  readonly answerId: string;
  readonly projectId: string;
  readonly at: (topic: Topic, page: string) => string;
  readonly page: (path: string) => string;
  readonly organize: (order: "related" | "folders") => void;
}

const review = "Review";
const code = "Code and Git";
const firstTime = "First time";

export const startingPoints = {
  onboarding_try: {
    group: firstTime,
    label: "Try a review",
    look: "A made-up change with one false claim to catch. It needs no machine.",
    open: async ({ page }) => page("/topics/sample/review?claim=once"),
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
  review: {
    group: review,
    label: "Review",
    look: "Three changes at once, with marks for a claim to look at again, a video and a picture. The checkout tests belong to no single change, so they are under About the whole change.",
    open: async ({ at }) => at("seat", "review"),
  },
  claim: {
    group: review,
    label: "A claim",
    look: "A proven claim in the proof, with the lines it cites and arrows to the other claims.",
    open: async ({ at }) => at("seat", "review?claim=seat-2"),
  },
  doubt: {
    group: review,
    label: "A doubt",
    look: "The doubt is the first of five claims, with its reason and Reject first.",
    open: async ({ at }) => at("seat", "review?claim=seat-3"),
  },
  stale: {
    group: review,
    label: "A stale claim",
    look: "The cited code changed after the check and the approval, so both are asked for again.",
    open: async ({ at }) => at("seat", "review?claim=seat-4"),
  },
  settled: {
    group: review,
    label: "Nothing needs you",
    look: "A small change with two proven claims, no evidence and no briefing.",
    open: async ({ at }) => at("search", "review"),
  },
  videos: {
    group: review,
    label: "Before and after videos",
    look: "Two videos that play, pause and seek together. Comment keeps the moment they are at.",
    open: async ({ at }) => at("seat", "review?evidence=slow-bank"),
  },
  pictures: {
    group: review,
    label: "Before and after pictures",
    look: "The message somebody reads when the bank is slow.",
    open: async ({ at }) => at("seat", "review?evidence=message"),
  },
  timing: {
    group: review,
    label: "Timing",
    look: "How much faster the tests are. It belongs to the whole change.",
    open: async ({ at }) => at("seat", "review?evidence=tests"),
  },
  diff: {
    group: review,
    label: "A changed file",
    look: "Its diff, with the claim that cites it marked on the lines.",
    open: async ({ at }) => at("seat", "review?path=src/checkout/checkout.ts"),
  },
  comments: {
    group: review,
    label: "Comments on lines",
    look: "An answer under a removed line, a settled comment folded to one row, and one that didn't reach the agent. Try again delivers it. Press a line number to write one.",
    open: async ({ at }) => at("limit", "review?path=src/answer.ts&proof=open"),
  },
  news: {
    group: review,
    label: "New answers",
    look: "In the sidebar, the shared rate limit has a new answer and a comment that wasn't delivered. Each opens its comment, and an answer somebody has seen is gone from the row.",
    open: async ({ at }) => at("seat", "review"),
  },
  by_folder: {
    group: review,
    label: "By folder",
    look: "The same files folder by folder, with the marks on each folder.",
    open: async ({ at, organize }) => {
      organize("folders");
      return at("seat", "review");
    },
  },
  not_grouped: {
    group: review,
    label: "Not grouped yet",
    look: "Files by folder until somebody asks. Group changes makes the groups.",
    open: async ({ at }) => at("reminders", "review"),
  },
  repeats: {
    group: review,
    label: "Repeats and supporting files",
    look: "Two changes. The shared limit comes first, 14 desks that call it are folded, and each change keeps its tests, guide, workflow or one-line export in one folded row, which says that a test was removed.",
    open: async ({ at }) => at("limit", "review?path=src/common/limit.ts"),
  },
  moves: {
    group: review,
    label: "Moves and real changes",
    look: "A move of nine screens. What to read is open, two repeated edits have a row each, and 8 files that Git proves unchanged have their own.",
    open: async ({ at }) => at("screens", "review"),
  },
  files: {
    group: code,
    label: "Files",
    look: "The tree with the changed files marked, and a file that can be edited.",
    open: async ({ at }) => at("seat", "files?path=src/seats/hold.ts"),
  },
  monorepo: {
    group: code,
    label: "Files of a monorepo",
    look: "The kiosk pinned by hand, the folders this change touches, and 100 other files folded. Organize for me suggests the rest.",
    open: async ({ at }) => at("crossing", "files"),
  },
  ask_files: {
    group: code,
    label: "Ask Files",
    look: "A question in the search. Enter gives three places in the code, one of them in the archive.",
    open: async ({ at }) =>
      at("crossing", `files?find=${encodeURIComponent("where do we check who owns a crossing?")}`),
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
    open: async ({ at }) => at("legend", "review"),
  },
  synced: {
    group: "Projects",
    label: "A synced project",
    look: "The header says Synced, and the project says what is copied.",
    open: async ({ at }) => at("maps", "review"),
  },
  pairing: {
    group: "Connection",
    label: "Pairing",
    look: "A browser the machine doesn't know yet.",
  },
} as const satisfies StartingPoints<Ready>;

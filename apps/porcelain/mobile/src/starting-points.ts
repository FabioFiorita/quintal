import type { StartingPoints } from "@quintal/api/client/local";
import type { Target } from "./features/topic/place.ts";
import type { TopicView } from "./features/topic/views.ts";

type Topic = "seat" | "search" | "reminders" | "maps" | "legend" | "limit";

export interface World {
  readonly topics: Readonly<Record<Topic, string>>;
  readonly answerId: string;
  readonly topic: (topic: Topic, view: TopicView, target?: Target) => string;
  readonly proof: (topic: Topic, view: TopicView, target: Target) => string;
  readonly organize: (
    order: "claims" | "related",
    supporting?: "hidden" | "shown",
  ) => Promise<unknown>;
  readonly forget: () => Promise<void>;
}

const home = "Home";
const review = "Review";
const proof = "Proof";
const machine = "Machine";

export const startingPoints = {
  home: {
    group: home,
    label: "Topics",
    look: "Three projects, one of them synced, with doubts and claims not checked.",
    open: async () => "/",
  },
  topic_explainer: {
    group: review,
    label: "Explainer",
    look: "The builder's page with its slider. Its links and the claims under it open the proof.",
    open: async ({ topic }) => topic("seat", "explainer"),
  },
  topic_walkthrough: {
    group: review,
    label: "Walkthrough",
    look: "A change with no page of its own, told by its claims.",
    open: async ({ topic }) => topic("search", "explainer"),
  },
  topic_claims: {
    group: review,
    label: "Claims",
    look: "Two proven, a doubt, a stale one and one not checked. A decision opens the next claim.",
    open: async ({ topic }) => topic("seat", "claims"),
  },
  topic_evidence: {
    group: review,
    label: "Evidence",
    look: "One recording at full width, switched between before and after without losing its place.",
    open: async ({ topic }) => topic("seat", "evidence"),
  },
  topic_pictures: {
    group: review,
    label: "Pictures",
    look: "One picture at full width, switched between before and after.",
    open: async ({ topic }) => topic("seat", "evidence", { evidence: "message" }),
  },
  topic_timing: {
    group: review,
    label: "Timing",
    look: "How much faster the tests are.",
    open: async ({ topic }) => topic("seat", "evidence", { evidence: "tests" }),
  },
  topic_changes: {
    group: review,
    label: "Changes",
    look: "Files under their claims, with what is left to review. A test and a README are hidden.",
    open: async ({ topic, organize }) => {
      await organize("claims");
      return topic("seat", "changes");
    },
  },
  topic_not_grouped: {
    group: review,
    label: "Not grouped by change yet",
    look: "By change before anybody asked. Group changes makes the groups.",
    open: async ({ topic, organize }) => {
      await organize("related");
      return topic("seat", "changes");
    },
  },
  topic_by_change: {
    group: review,
    label: "By change",
    look: "Two changes. The shared limit comes first, 14 desks that call it are folded, and 4 supporting files are hidden.",
    open: async ({ topic, organize }) => {
      await organize("related");
      return topic("limit", "changes");
    },
  },
  topic_by_change_supporting: {
    group: review,
    label: "By change, with supporting files",
    look: "The same changes with their test, guide and workflow, then the one file no group explains.",
    open: async ({ topic, organize }) => {
      await organize("related", "shown");
      return topic("limit", "changes");
    },
  },
  topic_history: {
    group: review,
    label: "History",
    look: "An answered question with its commits and lines, above the log.",
    open: async ({ topic, answerId }) => topic("seat", "history", { answer: answerId }),
  },
  topic_empty: {
    group: review,
    label: "A new topic",
    look: "No explainer, claims or evidence yet.",
    open: async ({ topic }) => topic("reminders", "claims"),
  },
  topic_other_branch: {
    group: review,
    label: "On another branch",
    look: "Somebody switched the worktree, so the page says so.",
    open: async ({ topic }) => topic("legend", "changes"),
  },
  proof: {
    group: proof,
    label: "Proof of a claim",
    look: "The doubt's cited lines in the diff, with the reason and the three answers.",
    open: async ({ proof: open }) => open("seat", "claims", { claim: "seat-3", cite: 1 }),
  },
  proof_change: {
    group: proof,
    label: "A changed file",
    look: "The diff, why it is shown, and Mark reviewed.",
    open: async ({ proof: open }) =>
      open("seat", "changes", { scope: "topic", path: "src/checkout/checkout.ts" }),
  },
  pairing: {
    group: machine,
    label: "Pairing",
    look: "A device that no machine knows yet. Paste a link, or a token with an address.",
    open: async ({ forget }) => {
      await forget();
      return "/";
    },
  },
  settings: {
    group: machine,
    label: "Settings",
    look: "Local only or synced for each project, appearance, language and the machine.",
    open: async () => "/settings",
  },
} as const satisfies StartingPoints<World>;

import type { StartingPoints } from "@quintal/api/client/local";
import type { Target } from "./features/topic/place.ts";
import type { TopicView } from "./features/topic/views.ts";

type Topic = "seat" | "search" | "reminders" | "maps" | "legend" | "limit" | "crossing";

export interface World {
  readonly topics: Readonly<Record<Topic, string>>;
  readonly answerId: string;
  readonly topic: (topic: Topic, view: TopicView, target?: Target) => string;
  readonly proof: (topic: Topic, view: TopicView, target: Target) => string;
  readonly organize: (
    order: "related" | "folders",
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
    look: "Four projects, one of them synced, with doubts and claims not checked.",
    open: async () => "/",
  },
  topic_review: {
    group: review,
    label: "Review",
    look: "Three changes at once, with marks for a claim to look at again, a video and a picture. Claims, Evidence and the briefing are one press away.",
    open: async ({ topic }) => topic("seat", "review"),
  },
  topic_claim: {
    group: review,
    label: "A claim",
    look: "The claims with the doubt first and open, with its reason and the three answers.",
    open: async ({ topic }) => topic("seat", "review", { claim: "seat-3" }),
  },
  topic_settled: {
    group: review,
    label: "Nothing needs you",
    look: "A small change with two proven claims, no evidence and no briefing.",
    open: async ({ topic }) => topic("search", "review"),
  },
  topic_by_folder: {
    group: review,
    label: "By folder",
    look: "The same files folder by folder, with the marks on each folder.",
    open: async ({ topic, organize }) => {
      await organize("folders");
      return topic("seat", "review");
    },
  },
  topic_not_grouped: {
    group: review,
    label: "Not grouped yet",
    look: "Files by folder until somebody asks. Group changes makes the groups.",
    open: async ({ topic }) => topic("reminders", "review"),
  },
  topic_repeats: {
    group: review,
    label: "Repeats and supporting files",
    look: "Two changes. The shared limit comes first, 14 desks that call it are folded, and 4 supporting files are hidden by kind.",
    open: async ({ topic }) => topic("limit", "review"),
  },
  topic_supporting: {
    group: review,
    label: "Supporting files shown",
    look: "The same changes with their test, guide and workflow, then the one file no group explains.",
    open: async ({ topic, organize }) => {
      await organize("related", "shown");
      return topic("limit", "review");
    },
  },
  topic_files: {
    group: review,
    label: "Files",
    look: "The folders of the branch, with search and the changed files marked.",
    open: async ({ topic }) => topic("seat", "files"),
  },
  topic_monorepo: {
    group: review,
    label: "Files of a monorepo",
    look: "A pinned app, then the folder this change touched, with the rest behind All other files. Organize suggests more.",
    open: async ({ topic }) => topic("crossing", "files"),
  },
  topic_history: {
    group: review,
    label: "History",
    look: "An answered question with its commits and lines, above the log.",
    open: async ({ topic, answerId }) => topic("seat", "history", { answer: answerId }),
  },
  topic_other_branch: {
    group: review,
    label: "On another branch",
    look: "Somebody switched the worktree, so the page says so.",
    open: async ({ topic }) => topic("legend", "review"),
  },
  proof: {
    group: proof,
    label: "Proof of a claim",
    look: "The doubt's cited lines in the diff, with the reason and the three answers.",
    open: async ({ proof: open }) => open("seat", "review", { claim: "seat-3", cite: 1 }),
  },
  proof_briefing: {
    group: proof,
    label: "The briefing",
    look: "The builder's page with its slider. Its links open a claim or lines, and Back returns to it.",
    open: async ({ proof: open }) => open("seat", "review", { briefing: "open" }),
  },
  proof_video: {
    group: proof,
    label: "Recordings",
    look: "One recording at full width, switched between before and after without losing its place.",
    open: async ({ proof: open }) => open("seat", "review", { evidence: "slow-bank" }),
  },
  proof_pictures: {
    group: proof,
    label: "Pictures",
    look: "One picture at full width, switched between before and after.",
    open: async ({ proof: open }) => open("seat", "review", { evidence: "message" }),
  },
  proof_timing: {
    group: proof,
    label: "Timing",
    look: "How much faster the tests are.",
    open: async ({ proof: open }) => open("seat", "review", { evidence: "tests" }),
  },
  proof_change: {
    group: proof,
    label: "A changed file",
    look: "The diff, why it is shown, and Mark group reviewed.",
    open: async ({ proof: open }) =>
      open("seat", "review", { scope: "topic", path: "src/checkout/checkout.ts" }),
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

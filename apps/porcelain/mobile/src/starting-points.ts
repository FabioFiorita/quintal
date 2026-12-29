import type { StartingPoints } from "@quintal/api/client/local";
import type { Target } from "./features/topic/place.ts";

type Topic =
  | "seat"
  | "search"
  | "reminders"
  | "maps"
  | "legend"
  | "limit"
  | "screens"
  | "crossing"
  | "overtime"
  | "storm";

export interface World {
  readonly topics: Readonly<Record<Topic, string>>;
  readonly topic: (topic: Topic, target?: Target) => string;
  readonly proof: (topic: Topic, target: Target) => string;
  readonly organize: (order: "related" | "folders") => Promise<unknown>;
  readonly forget: () => Promise<void>;
}

const home = "Home";
const review = "Review";
const proof = "Proof";
const comments = "Comments";
const machine = "Machine";

export const startingPoints = {
  home: {
    group: home,
    label: "Reviews",
    look: "What needs you comes first, then the other reviews, from four projects.",
    open: async () => "/",
  },
  archive: {
    group: home,
    label: "Merged and archived",
    look: "Warn before a storm tide is merged and half read, so it stays and says Merged. Swipe a review to archive it, and undo it on its row. Archived opens the one already there.",
    open: async () => "/",
  },
  topic_review: {
    group: review,
    label: "Review",
    look: "What may surprise you comes first, and each line opens its code with the reason. Three changes at once, with marks for a claim to look at again, a video and a picture. The checkout tests belong to no single change, so they are under About the whole change.",
    open: async ({ topic }) => topic("seat"),
  },
  topic_settled: {
    group: review,
    label: "Nothing needs you",
    look: "A small change with two proven claims, no evidence and no briefing.",
    open: async ({ topic }) => topic("search"),
  },
  topic_by_folder: {
    group: review,
    label: "By folder",
    look: "The same files folder by folder, with the marks on each folder.",
    open: async ({ topic, organize }) => {
      await organize("folders");
      return topic("seat");
    },
  },
  topic_not_grouped: {
    group: review,
    label: "Not grouped yet",
    look: "Files by folder until somebody asks. Group changes makes the groups.",
    open: async ({ topic }) => topic("reminders"),
  },
  topic_repeats: {
    group: review,
    label: "Repeats and supporting files",
    look: "Two changes. The shared limit comes first, 14 desks that call it are folded, and each change keeps its tests, guide, workflow or one-line export in one folded row, which says that a test was removed.",
    open: async ({ topic }) => topic("limit"),
  },
  topic_moves: {
    group: review,
    label: "Moves and real changes",
    look: "A move of nine screens. What to read is open, and two repeated edits have a row each. A moved file says Moved, and opens with where it came from.",
    open: async ({ topic }) => topic("screens"),
  },
  topic_find_file: {
    group: review,
    label: "Find a file",
    look: "Type crossing. The changed file comes first, then the files this change doesn't touch.",
    open: async ({ topic }) => topic("crossing"),
  },
  topic_approved: {
    group: review,
    label: "An approved change",
    look: "Approved at its last commit, with the agent's answer in the bar at the bottom. Press it to read the answer and reply.",
    open: async ({ topic }) => topic("crossing"),
  },
  topic_approved_earlier: {
    group: review,
    label: "New commits after the approval",
    look: "The bar says that commits came after the approval and offers to approve again.",
    open: async ({ topic }) => topic("screens"),
  },
  topic_other_branch: {
    group: review,
    label: "On another branch",
    look: "Somebody switched the worktree, so the page says so.",
    open: async ({ topic }) => topic("legend"),
  },
  proof: {
    group: proof,
    label: "Proof of a claim",
    look: "The doubt's cited lines in the diff, with the reason and the three answers.",
    open: async ({ proof: open }) => open("seat", { claim: "seat-3", cite: 1 }),
  },
  proof_briefing: {
    group: proof,
    label: "The briefing",
    look: "The builder's page with its slider. Its links open a claim or lines, and Back returns to it.",
    open: async ({ proof: open }) => open("seat", { briefing: "open" }),
  },
  proof_video: {
    group: proof,
    label: "Recordings",
    look: "One recording at full width, switched between before and after without losing its place.",
    open: async ({ proof: open }) => open("seat", { evidence: "slow-bank" }),
  },
  proof_pictures: {
    group: proof,
    label: "Pictures",
    look: "One picture at full width, switched between before and after.",
    open: async ({ proof: open }) => open("seat", { evidence: "message" }),
  },
  proof_timing: {
    group: proof,
    label: "Timing",
    look: "How much faster the tests are.",
    open: async ({ proof: open }) => open("seat", { evidence: "tests" }),
  },
  proof_change: {
    group: proof,
    label: "A changed file",
    look: "The diff, why it is shown, and Mark group reviewed.",
    open: async ({ proof: open }) =>
      open("seat", { scope: "topic", path: "src/checkout/checkout.ts" }),
  },
  proof_changed_again: {
    group: proof,
    label: "Changed again",
    look: "A file that was read, commented on and fixed opens on only the fix, with one press to the whole change. In the review it says Changed again.",
    open: async ({ proof: open }) =>
      open("overtime", { scope: "topic", path: "apps/office/src/overtime.ts" }),
  },
  comments_lines: {
    group: comments,
    label: "Comments in the code",
    look: "An answer under a removed line, a settled comment and one the agent didn't get. Press a line, then another, to comment on both.",
    open: async ({ proof: open }) => open("limit", { scope: "topic", path: "src/answer.ts" }),
  },
  comments_answers: {
    group: comments,
    label: "New answers",
    look: "One rate limit for every ticket desk has an answer to read and a comment that wasn't delivered, and each opens over the list.",
    open: async () => "/",
  },
  comments_moment: {
    group: comments,
    label: "A moment of a video",
    look: "Play the recording, press Comment, and the time it stopped at goes with the comment.",
    open: async ({ proof: open }) => open("seat", { evidence: "slow-bank" }),
  },
  comments_words: {
    group: comments,
    label: "Words of the briefing",
    look: "Hold a word to select it. Comment appears under the page.",
    open: async ({ proof: open }) => open("seat", { briefing: "open" }),
  },
  pairing: {
    group: machine,
    label: "Pairing",
    look: "A device that no machine knows yet. Sign in, or press Use a link or token to paste one.",
    open: async ({ forget }) => {
      await forget();
      return "/";
    },
  },
  settings: {
    group: machine,
    label: "Settings",
    look: "Appearance, language and the machine.",
    open: async () => "/settings",
  },
} as const satisfies StartingPoints<World>;

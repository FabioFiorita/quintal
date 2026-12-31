import type { StartingPoints } from "@quintal/api/client/local";
import { signInStartingPoints, type SignInSetup } from "@quintal/auth/client/starting-points";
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

export interface World extends SignInSetup {
  readonly topics: Readonly<Record<Topic, string>>;
  readonly topic: (topic: Topic, target?: Target) => string;
  readonly proof: (topic: Topic, target: Target) => string;
  readonly samples: (area?: string) => string;
  readonly asks: string;
  readonly organize: (order: "related" | "folders") => Promise<unknown>;
  readonly notify: (topic: Topic, title: string) => Promise<void>;
  readonly turnOff: () => Promise<void>;
}

const home = "Home";
const review = "Review";
const proof = "Proof";
const comments = "Comments";
const samples = "Code samples";
const account = "Account";
const signingIn = "First run and sign-in";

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
    look: "Warn before a storm tide is merged and half read, so it stays and its number is purple. Swipe a review to label or archive it, and undo it on its row. Archived opens the one already there.",
    open: async () => "/",
  },
  "topic-review": {
    group: review,
    label: "Review",
    look: "What may surprise you comes first, and each line opens its code with the reason. Under it stands what the agent that built it thinks, with Fix it, Leave it and Reply. Three changes at once, with marks for a claim to look at again, a video and a picture. The measurements belong to no single change, so they are under About the whole change.",
    open: async ({ topic }) => topic("seat"),
  },
  "topic-setup": {
    group: review,
    label: "A project's first review",
    look: "Nobody chose the agent for Paper Maps yet, so its review starts with the choices: the agent, the account, the model, how hard it thinks and when to ask. They begin with the last project's, except the account. The review can be read meanwhile, and Start sends the agent to look at it.",
    open: async ({ topic }) => topic("maps"),
  },
  "topic-settled": {
    group: review,
    label: "Nothing needs you",
    look: "A small change with two proven claims, no evidence and no briefing.",
    open: async ({ topic }) => topic("search"),
  },
  "topic-by-folder": {
    group: review,
    label: "By folder",
    look: "The same files folder by folder, with the marks on each folder.",
    open: async ({ topic, organize }) => {
      await organize("folders");
      return topic("seat");
    },
  },
  "topic-not-written": {
    group: review,
    label: "Not written yet",
    look: "Files by folder until the agent that built it writes the review. Nobody knows its chat, so the page makes a message to copy.",
    open: async ({ topic }) => topic("reminders"),
  },
  "topic-repeats": {
    group: review,
    label: "Repeats and supporting files",
    look: "Two changes. The shared limit comes first, 14 desks that call it are folded, and each change keeps its tests, guide, workflow or one-line export in one folded row, which says that a test was removed.",
    open: async ({ topic }) => topic("limit"),
  },
  "topic-moves": {
    group: review,
    label: "Quick steps first",
    look: "One line says how much is routine. The first step only moves nine screens: its parts are folded, Git's counts are under it, and the one file whose code changed is open. Three real changes follow.",
    open: async ({ topic }) => topic("screens"),
  },
  "topic-find-file": {
    group: review,
    label: "Find a file",
    look: "Type crossing. The changed file comes first, then the files this change doesn't touch.",
    open: async ({ topic }) => topic("crossing"),
  },
  "topic-approved": {
    group: review,
    label: "An approved change",
    look: "Approved at its last commit, with the agent's answer in the bar at the bottom. Press it to read the answer and reply.",
    open: async ({ topic }) => topic("crossing"),
  },
  "topic-approved-earlier": {
    group: review,
    label: "New commits after the approval",
    look: "The bar says that commits came after the approval and offers to approve again.",
    open: async ({ topic }) => topic("screens"),
  },
  "topic-other-branch": {
    group: review,
    label: "On another branch",
    look: "Somebody switched the worktree, so the page says so.",
    open: async ({ topic }) => topic("legend"),
  },
  "change-samples": {
    group: review,
    label: "Code samples of a change",
    look: "One folded row above the changes names two kinds of parts. Open it to see one real file of each, with the 13 desks like the first. A comment on one can count for all of them. Large changes nobody read yet offer Show samples.",
    open: async ({ topic }) => topic("limit"),
  },
  proof: {
    group: proof,
    label: "Proof of a claim",
    look: "The doubt's cited lines in the diff, with the reason and the three answers.",
    open: async ({ proof: open }) => open("seat", { claim: "seat-3", cite: 1 }),
  },
  "proof-briefing": {
    group: proof,
    label: "The briefing",
    look: "The builder's page with its slider. Its links open a claim or lines, and Back returns to it.",
    open: async ({ proof: open }) => open("seat", { briefing: "open" }),
  },
  "proof-video": {
    group: proof,
    label: "Recordings",
    look: "One recording at full width, switched between before and after without losing its place.",
    open: async ({ proof: open }) => open("seat", { evidence: "slow-bank" }),
  },
  "proof-pictures": {
    group: proof,
    label: "Pictures",
    look: "One picture at full width, switched between before and after.",
    open: async ({ proof: open }) => open("seat", { evidence: "message" }),
  },
  "proof-timing": {
    group: proof,
    label: "Measurements",
    look: "The three measurements on one page, each with its own comments. The arrows count them as one.",
    open: async ({ proof: open }) => open("seat", { evidence: "tests" }),
  },
  "proof-change": {
    group: proof,
    label: "A changed file",
    look: "The diff, why it is shown, and Mark group reviewed.",
    open: async ({ proof: open }) =>
      open("seat", { scope: "topic", path: "src/checkout/checkout.ts" }),
  },
  "proof-changed-again": {
    group: proof,
    label: "Changed again",
    look: "A file that was read, commented on and fixed opens on only the fix, with one press to the whole change. In the review it says Changed again.",
    open: async ({ proof: open }) =>
      open("overtime", { scope: "topic", path: "apps/office/src/overtime.ts" }),
  },
  "comments-lines": {
    group: comments,
    label: "Comments in the code",
    look: "An answer under a removed line, a settled comment and one the agent didn't get. Press a line, then another, to comment on both.",
    open: async ({ proof: open }) => open("limit", { scope: "topic", path: "src/answer.ts" }),
  },
  "comments-answers": {
    group: comments,
    label: "New answers",
    look: "One rate limit for every ticket desk has an answer to read and a comment that wasn't delivered, and each opens over the list.",
    open: async () => "/",
  },
  "comments-moment": {
    group: comments,
    label: "A moment of a video",
    look: "Play the recording, press Comment, and the time it stopped at goes with the comment.",
    open: async ({ proof: open }) => open("seat", { evidence: "slow-bank" }),
  },
  "comments-words": {
    group: comments,
    label: "Words of the briefing",
    look: "Hold a word to select it. Comment appears under the page.",
    open: async ({ proof: open }) => open("seat", { briefing: "open" }),
  },
  ask: {
    group: home,
    label: "Ask for a review",
    look: "The way to the project's settings, then two pull requests without a review. One has two chats to choose from. The draft has none, so its button writes a message to copy. Asking opens the new review.",
    open: async ({ asks }) => asks,
  },
  samples: {
    group: samples,
    label: "Samples of one part",
    look: "Two kinds of parts as cards in the order they work, with the first lines of one real file each. Open the 11 files like the first: one is built another way. Press a line to comment on it for every file like it, then copy the comments at the bottom.",
    open: async ({ samples: open }) => open("The pages in every app"),
  },
  "samples-start": {
    group: samples,
    label: "Before any sample",
    look: "The question first, then cards for the part seen before and for the largest folders, each with how much code it has. Any other words find no agent here, so they show what a failed reading says.",
    open: async ({ samples: open }) => open(),
  },
  "computer-off": {
    group: account,
    label: "The computer is off",
    look: "The story, claims, pictures and comments still open. A note says what needs the computer, and no button that needs it is there.",
    open: async ({ topic, turnOff }) => {
      await turnOff();
      return topic("seat");
    },
  },
  "first-run": {
    group: signingIn,
    label: "First run from the start",
    look: "The first run from its first screen. I already have an account opens the sign-in.",
    open: ({ signOut }) => signOut(),
  },
  ...signInStartingPoints,
  notification: {
    group: home,
    label: "A notification",
    look: "Leave the app within five seconds. The notification says which review is ready, and pressing it opens A scale bar on every page, whether the app was open or stopped.",
    open: async ({ notify }) => {
      await notify("maps", "A scale bar on every page");
      return "/";
    },
  },
  settings: {
    group: account,
    label: "Settings",
    look: "A sheet with the name and email, the computers with what is installed on them, each project, merged reviews, how reviews work, appearance and language, and help. Each row opens its own page in the sheet.",
    open: async () => "/account",
  },
} as const satisfies StartingPoints<World>;

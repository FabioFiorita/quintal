import type { StartingPoints } from "@quintal/api/client/local";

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

export interface Ready {
  readonly at: (topic: Topic, page: string) => string;
  readonly page: (path: string) => string;
  readonly samples: (search: string) => string;
  readonly asks: () => string;
  readonly turnOff: () => void;
  readonly linkAnother: () => Promise<string>;
  readonly organize: (order: "related" | "folders") => void;
}

const review = "Review";

export const startingPoints = {
  account: {
    group: "Account",
    label: "Account",
    look: "The name, the sign-in, the computers with what is installed on them, each project, merged reviews, the look and the language.",
    open: async ({ page }) => page("/account"),
  },
  preferences: {
    group: "Account",
    label: "Preferences",
    look: "The look and the language.",
    open: async ({ page }) => page("/account?section=preferences"),
  },
  projects: {
    group: "Account",
    label: "Projects",
    look: "Each project with the agent that checks its changes, its account, model and effort, and when Porcelain asks. Paper Maps waits for its choices. ~/.claude-work and ~/.codex-work exist here, and any other folder is refused. Then what happens to merged reviews, and how reviews work with an agent.",
    open: async ({ page }) => page("/account?section=projects"),
  },
  review: {
    group: review,
    label: "Review",
    look: "What may surprise the person comes first. Under each line stands what the agent that built it thinks, with Fix it, Leave it and Reply, or that it is looking into it. Then three changes at once, with marks for a claim to look at again, a video and a picture. The measurements belong to no single change, so they are under About the whole change.",
    open: async ({ at }) => at("seat", "review"),
  },
  setup: {
    group: review,
    label: "A project's first review",
    look: "Nobody chose the agent for Paper Maps yet, so its review starts with the choices: the agent, the account, the model, how hard it thinks and when to ask. They begin with the last project's, except the account. The review can be read meanwhile, and Start sends the agent to look at it.",
    open: async ({ at }) => at("maps", "review"),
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
    label: "Measurements",
    look: "The three measurements of the whole change on one page, each with its own comments. The arrows count them as one.",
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
  approved: {
    group: review,
    label: "An approved change",
    look: "Approved at its last commit, with the agent's answer in the bar at the bottom.",
    open: async ({ at }) => at("crossing", "review"),
  },
  "approved-earlier": {
    group: review,
    label: "New commits after the approval",
    look: "The bar says that commits came after the approval and offers to approve again.",
    open: async ({ at }) => at("screens", "review"),
  },
  "changed-again": {
    group: review,
    label: "Changed again",
    look: "One file was read, commented on and fixed, so it says Changed again and opens on only the fix, with one press to the whole change. Another is new, and a third is still reviewed. One line above the groups names the file, until it is reviewed again.",
    open: async ({ at }) => at("overtime", "review?path=apps/office/src/overtime.ts&proof=open"),
  },
  news: {
    group: review,
    label: "New answers",
    look: "In the sidebar, the shared rate limit has a new answer and a comment that wasn't delivered. Each opens its comment, and an answer somebody has seen is gone from the row.",
    open: async ({ at }) => at("seat", "review"),
  },
  "by-folder": {
    group: review,
    label: "By folder",
    look: "The same files folder by folder, with the marks on each folder.",
    open: async ({ at, organize }) => {
      organize("folders");
      return at("seat", "review");
    },
  },
  "not-written": {
    group: review,
    label: "Not written yet",
    look: "Files by folder until the agent that built it writes the review. Nobody knows its chat, so the page makes a message to paste. In the sidebar, this review says Being prepared.",
    open: async ({ at }) => at("reminders", "review"),
  },
  question: {
    group: review,
    label: "A question from the agent",
    look: "The sidebar says 1 question. It opens at the end of the review, with two answers to press, the recommended one marked, and a way to write another.",
    open: async ({ at }) => at("screens", "review"),
  },
  repeats: {
    group: review,
    label: "Repeats and supporting files",
    look: "Two changes. The shared limit comes first, 14 desks that call it are folded, and each change keeps its tests, guide, workflow or one-line export in one folded row, which says that a test was removed.",
    open: async ({ at }) => at("limit", "review?path=src/common/limit.ts"),
  },
  "change-samples": {
    group: review,
    label: "Code samples of a change",
    look: "One folded line above the changes names two kinds of parts. Open it to see one real file of each, with the 13 desks like the first. A comment on one can count for all of them. Large changes nobody read yet offer Show samples.",
    open: async ({ at }) => at("limit", "review"),
  },
  moves: {
    group: review,
    label: "Quick steps first",
    look: "One line says how much is routine. The first step only moves nine screens: its parts are folded, Git's counts are under it, and the one file whose code changed is open. Three real changes follow.",
    open: async ({ at }) => at("screens", "review"),
  },
  "find-file": {
    group: review,
    label: "Find a file",
    look: "The changed file first, then the files this change doesn't touch. A press opens one in the proof.",
    open: async ({ at }) => at("crossing", "review?find=crossing"),
  },
  archive: {
    group: review,
    label: "Merged and archived",
    look: "A merged review that is half read stays in the list with a purple number. Read its last file, and it goes to Archived by itself within five minutes. The one already there opens as it was left.",
    open: async ({ at }) => at("storm", "review"),
  },
  pull: {
    group: review,
    label: "Something to pull",
    look: "Origin has a newer commit, so the header shows Pull. It goes away once the commit is here.",
    open: async ({ at }) => at("maps", "review"),
  },
  "other-branch": {
    group: review,
    label: "On another branch",
    look: "Somebody switched the worktree, so the page says so. Claims and groups wait until it is back.",
    open: async ({ at }) => at("legend", "review"),
  },
  ask: {
    group: "Ask for a review",
    label: "Changes without a review",
    look: "The way to the project's settings, then two pull requests. One has two chats to choose from. The draft has none, so its button writes a message to paste. Asking opens the new review.",
    open: async ({ asks }) => asks(),
  },
  samples: {
    group: "Code samples",
    label: "Samples of one part",
    look: "Two kinds of parts from three apps, as cards in the order they work. The first opens beside them, with its lines marked. Its other files are folded, and the ones built another way come first and say how. Press a line number to comment on every file like it.",
    open: async ({ samples }) => samples("?area=The+pages+in+every+app"),
  },
  "samples-start": {
    group: "Code samples",
    label: "Choosing what to see",
    look: "A question, and cards for what was seen before and the largest folders, each with how much code it has. A part that nobody read yet fails here, with Try again.",
    open: async ({ samples }) => samples(""),
  },
  "computer-off": {
    group: "Account",
    label: "The computer is off",
    look: "The story, claims, pictures and comments still open. A note says what needs the computer, and no button that needs it is there.",
    open: async ({ at, turnOff }) => {
      turnOff();
      return at("seat", "review");
    },
  },
  link: {
    group: "Account",
    label: "Link a computer",
    look: "Asks whether a computer called attic belongs in the account.",
    open: async ({ page, linkAnother }) => page(`/link/${await linkAnother()}`),
  },
  "signed-out": {
    group: "Account",
    label: "Signed out",
    look: "Sign in, with the way to a new account. Afterwards the review it was opened for appears.",
  },
} as const satisfies StartingPoints<Ready>;

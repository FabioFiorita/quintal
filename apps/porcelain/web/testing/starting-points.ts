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
  readonly code: (search: string) => string;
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
    look: "The look, the language, and the switch for usage numbers.",
    open: async ({ page }) => page("/account?section=preferences"),
  },
  projects: {
    group: "Account",
    label: "Projects",
    look: "Each project with the agent that checks its changes, its account, model and effort, and when Porcelain asks. Paper Maps waits for its choices. ~/.claude-work and ~/.codex-work exist here, and any other folder is refused. Under its choices, a project can be removed. Then what happens to merged reviews, and how reviews work with an agent.",
    open: async ({ page }) => page("/account?section=projects"),
  },
  review: {
    group: review,
    label: "Review",
    look: "What may surprise the person comes first. Under each line stands what the agent that built it thinks, with Fix it, Leave it and Reply, or that it is looking into it. One is a claim of that agent that the code doesn't keep. Then three changes at once, with marks for a video and a picture. The measurements belong to no single change, so they are under About the whole change.",
    open: async ({ at }) => at("seat", "review"),
  },
  setup: {
    group: review,
    label: "A project's first review",
    look: "Nobody chose the agent for Paper Maps yet, so its review starts with the choices: the agent, the account, the model, how hard it thinks and when to ask. They begin with the last project's, except the account. The review can be read meanwhile, and Start sends the agent to look at it.",
    open: async ({ at }) => at("maps", "review"),
  },
  settled: {
    group: review,
    label: "Nothing needs you",
    look: "A small change without alerts, evidence or a briefing.",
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
    look: "Its diff, with what was said about it on the lines.",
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
    look: "The sidebar says 1 question, and so do its group and its file. It opens on its line of the diff, with two answers to press, the recommended one marked, and a way to write another.",
    open: async ({ at }) => at("screens", "review"),
  },
  repeats: {
    group: review,
    label: "Repeats and supporting files",
    look: "Two changes. The shared limit comes first, 14 desks that call it are folded, and each change keeps its tests, guide, workflow or one-line export in one folded row, which says that a test was removed.",
    open: async ({ at }) => at("limit", "review?path=src/common/limit.ts"),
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
    look: "Somebody switched the worktree, so the page says so. The groups wait until it is back.",
    open: async ({ at }) => at("legend", "review"),
  },
  ask: {
    group: review,
    label: "Changes without a review",
    look: "Above the reviews, Without a review is open with two pull requests. One has two chats to choose from. The draft has none, so its button writes a message to paste. Asking opens the new review.",
    open: async ({ asks }) => asks(),
  },
  files: {
    group: "Code",
    label: "Every file of a project",
    look: "The apps that open reviews change come first, with only the code beside each change. All files opens the whole project: folders first, each opened in place, then the files beside them. .env is on the computer and isn't here, because Git ignores it. Find a file searches names and folders, and a press opens one beside the list.",
    open: async ({ code }) => code(""),
  },
  patterns: {
    group: "Code",
    label: "Patterns of one part",
    look: "Three kinds of files from three apps, each with its ways and how many files each way has. The forms come first, and their two ways are side by side with the lines that differ marked. Start thread opens a message you can change, and nothing leaves this machine.",
    open: async ({ code }) => code("?tab=patterns&area=The+forms+and+pages+in+every+app"),
  },
  "patterns-start": {
    group: "Code",
    label: "Choosing what to compare",
    look: "A question, what was read before, and the places an agent listed in each app. A part that nobody read says what it takes before it starts. Any other words fail here, with Try again. The harbor gates is read forever.",
    open: async ({ code }) => code("?tab=patterns"),
  },
  "computer-off": {
    group: "Account",
    label: "The computer is off",
    look: "Nothing opens, and the page says to check that the computer is on, with Try again.",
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

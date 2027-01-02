import type { Builder, Citation } from "@porcelain/contracts";
import type { Replacements } from "@porcelain/daemon/start";
import { lines } from "./harbor.ts";

interface Claimed {
  readonly title: string;
  readonly statement: string;
  readonly citations: readonly Citation[];
}

export const seatClaims: readonly Claimed[] = [
  {
    title: "A slow bank never costs somebody their seat",
    statement: "When a payment fails, checkout keeps the seat held instead of releasing it.",
    citations: [
      lines(
        "src/checkout/checkout.ts",
        "if (!(await keepSeatForPayment",
        "  }",
        "The seat is held again before the card is charged.",
      ),
      lines(
        "src/seats/hold.ts",
        "export async function keepSeatForPayment",
        "return true;",
        "Only the order that holds the seat can keep it.",
      ),
    ],
  },
  {
    title: "Nobody is charged twice",
    statement: "Every attempt for one order uses the same key, so the bank charges it once.",
    citations: [
      lines(
        "src/payments/retry.ts",
        "idempotencyKey: orderId",
        "idempotencyKey: orderId",
        "The key is the order, not the attempt.",
      ),
      lines(
        "test/checkout.test.ts",
        "a second attempt never charges twice",
        "});",
        "The test ends with a single charge.",
      ),
    ],
  },
  {
    title: "The seat is held for the whole payment",
    statement: "The two extra minutes cover all three attempts.",
    citations: [
      lines(
        "src/payments/retry.ts",
        "for (let attempt = 1",
        "  }",
        "Three attempts run without extending the hold again.",
      ),
      lines(
        "src/seats/hold.ts",
        "const paymentMinutes",
        "const paymentMinutes",
        "The hold lasts two minutes in total.",
      ),
    ],
  },
  {
    title: "Each failure says what to do next",
    statement: "A timeout, an offline bank and a declined card have their own sentence.",
    citations: [
      {
        ...lines(
          "src/checkout/messages.ts",
          "timeout:",
          "seat_gone:",
          "One sentence for each reason.",
        ),
        excerpt: "",
      },
    ],
  },
  {
    title: "A declined card isn't tried again",
    statement: "Only a timeout or an offline bank gets another attempt.",
    citations: [
      lines(
        "src/payments/retry.ts",
        "const worthRetrying",
        "const worthRetrying",
        "A declined card isn't in this list.",
      ),
      lines(
        "src/payments/retry.ts",
        "if (result.paid ||",
        "if (result.paid ||",
        "Anything else ends the loop.",
      ),
    ],
  },
];

export const searchClaims: readonly Claimed[] = [
  {
    title: "A search reads one route",
    statement: "Departures are grouped by route once, and a search looks its route up.",
    citations: [
      lines(
        "src/search/search.ts",
        "const routes",
        "const routes",
        "Built once, when the file loads.",
      ),
      lines("src/search/search.ts", "return routes.get", "return routes.get", "One lookup."),
    ],
  },
  {
    title: "A route nobody sails gives an empty list",
    statement: "An unknown route answers with no departures instead of an error.",
    citations: [
      lines("src/search/search.ts", "return routes.get", "return routes.get", "The fallback."),
    ],
  },
];

export const mapsClaims: readonly Claimed[] = [
  {
    title: "The bar matches the map's scale",
    statement: "The label is worked out from the same number that draws the map.",
    citations: [
      lines("src/scale.ts", "export const barLabel", "export const barLabel", "Same constant."),
    ],
  },
];

interface Part {
  readonly title: string;
  readonly summary: string;
  readonly core?: RegExp;
  readonly repeats?: RegExp;
}

interface Step extends Part {
  readonly quick?: boolean;
  readonly sections?: readonly Part[];
  readonly supporting?: RegExp;
  readonly evidence?: readonly string[];
}

const steps: readonly Step[] = [
  {
    title: "Move the screens to features/",
    summary: "Each screen only moved to a folder of its own, and what opens it follows.",
    quick: true,
    sections: [
      { title: "Moved screens", summary: "", repeats: /src\/features\// },
      { title: "Import from the new folders", summary: "", repeats: /src\/links\// },
      {
        title: "Tests and docs",
        summary: "They name the new folders.",
        repeats: /screens\.test|pier\.test|docs\/screens/,
      },
    ],
  },
  {
    title: "Load a screen only when somebody opens it",
    summary: "Before, nine screens all loaded at the start. Now each loads when somebody opens it.",
    core: /src\/app\.ts/,
    repeats: /src\/menu\//,
  },
  {
    title: "Keep the chosen pier after a restart",
    summary: "The choice lived in memory. Now it's in a file, and the first pier is the default.",
    core: /src\/session/,
  },
  {
    title: "Say how late a ferry is in words",
    summary: "Before, the board showed a number alone. Now it says On time or 12 min late.",
    core: /format\/late/,
  },
  {
    title: "Extract the rate limit into common/limit.ts and call it from every desk",
    summary: "A blocked request now says when to try again. Each desk keeps its own number.",
    core: /common\/limit\.ts/,
    repeats: /routes\//,
    supporting: /limit\.test|desks\.test|docs\/limits|common\/index/,
  },
  {
    title: "Log each answer as one line of JSON",
    summary: "The route used to be part of a sentence that nothing could search.",
    core: /common\/log\.ts|src\/answer/,
  },
  {
    title: "Keep the seat while a payment retries",
    summary:
      "Checkout holds the seat again before it charges, and a failed payment no longer releases it.",
    core: /hold\.ts|checkout\.ts/,
    evidence: ["slow-bank"],
  },
  {
    title: "Retry only what a second attempt can fix",
    summary: "Three attempts with one key for the order. A declined card ends the loop.",
    core: /retry\.ts/,
    supporting: /checkout\.test/,
  },
  {
    title: "Say what to do next when a payment fails",
    summary: "One sentence for each reason, and each one says the seat is safe.",
    core: /messages\.ts/,
    evidence: ["message"],
  },
  {
    title: "Look a route up instead of reading every departure",
    summary: "The routes are grouped once, when the file loads.",
    core: /search\.ts/,
  },
  {
    title: "Remind people the evening before",
    summary: "The reminder goes out at seven in the evening.",
    core: /remind\.ts/,
  },
  {
    title: "Print a scale bar with its distance",
    summary: "The label comes from the number that draws the map.",
    core: /scale\.ts/,
  },
  {
    title: "Run the tests on every push",
    summary: "The desks had no check of their own.",
    supporting: /check\.yml/,
  },
];

const surprisesOf: Readonly<Record<string, readonly unknown[]>> = {
  "A scale bar on every page": [
    {
      kind: "added",
      text: "A long bar says 2000 m, and never 2 km.",
      why: "The label multiplies the centimeters and always ends in m.",
      reaction: "asks",
      path: "src/scale.ts",
      quote:
        "export const barLabel = (centimeters: number) => `${centimeters * metersPerCentimeter} m`;",
    },
  ],
  "Keep the seat while a payment retries": [
    {
      kind: "added",
      text: "Somebody who pays at once now has two minutes to finish instead of five.",
      why: "Checkout replaces the five-minute hold with one of two minutes, whatever time was left.",
      reaction: "objects",
      path: "src/seats/hold.ts",
      quote: "await seats.hold(seatId, { orderId, until: minutesAfter(now, paymentMinutes) });",
    },
    {
      kind: "removed",
      text: "A seat isn't free for others as soon as a payment fails.",
      why: "Checkout used to release the seat after the last attempt, and nothing releases it now before the hold ends.",
      reaction: "asks",
      path: "src/checkout/checkout.ts",
      quote: "await releaseSeat(order.seatId, order.id);",
    },
    {
      kind: "wrong",
      text: "Three slow attempts can outlast the two minutes, and the seat goes to somebody else.",
      why: "The agent says the hold covers all three. It's extended once, before the first, and nothing limits how long the bank can take.",
      reaction: "asks",
      path: "src/payments/retry.ts",
      quote: "for (let attempt = 1; attempt <= attempts; attempt++) {",
    },
  ],
  "One rate limit for every ticket desk": [
    {
      kind: "wrong",
      text: "Nothing would notice any more if two desks shared one count.",
      why: "The deleted test counted two desks apart, and the new one only checks when to try again.",
      reaction: "objects",
      path: "test/desks.test.ts",
      quote: 'expect(await counter.add("list-piers", request)).toBe(1);',
    },
    {
      kind: "added",
      text: "Every push now waits for the desks' tests.",
      why: "The repository had no workflow before, and this one runs on every push.",
      reaction: "asks",
      path: ".github/workflows/check.yml",
      quote: "on: push",
    },
  ],
};

export const opinions: Readonly<Record<string, string>> = {
  "Somebody who pays at once now has two minutes to finish instead of five.":
    "The alert is right. Two minutes is meant for a payment that is tried again, and people who pay at once lost three. I'd keep whichever time is longer.",
  "Three slow attempts can outlast the two minutes, and the seat goes to somebody else.":
    "I was wrong about this one. I'd extend the hold before each attempt.",
};

const titleIn = (prompt: string) => /^The change: (.+)$/m.exec(prompt)?.[1] ?? "";

export function stepsFor(files: readonly string[]) {
  const named = (wanted: RegExp | undefined) => files.filter((path) => wanted?.test(path));
  const part = ({ title, summary, core, repeats }: Part) => ({
    title,
    summary,
    core: named(core),
    repeats: named(repeats),
  });
  return steps
    .map(({ sections = [], supporting, evidence = [], quick = false, ...step }) => ({
      ...part(step),
      quick,
      sections: sections.map(part),
      supporting: named(supporting),
      evidence,
    }))
    .filter(
      ({ sections, supporting, ...step }) =>
        supporting.length > 0 ||
        [step, ...sections].some(({ core, repeats }) => core.length + repeats.length > 0),
    );
}

export const comparedArea = "The forms and pages in every app";
const neverRead = "The harbor gates";

const placesAnswer = {
  places: ["crew", "kiosk", "office"].flatMap((app) =>
    ["pages", "forms", "lists"].map((kind) => ({
      part: `${app[0]?.toUpperCase()}${app.slice(1)} app`,
      folder: `apps/${app}`,
      name: `${kind[0]?.toUpperCase()}${kind.slice(1)}`,
      like: [`apps/${app}/src/${kind}/*.ts`],
      except: [],
    })),
  ),
};

const pieceIn = (path: string, first: number, last: number, opening: string, key: number[]) => ({
  path,
  first,
  last,
  opening,
  key: { first: key[0], last: key.at(-1) },
});
const wayOf = (name: string, how: string, sign: string, piece: object) => ({
  name,
  how,
  sign,
  piece,
  reason: null as string | null,
  files: [],
});

const told = pieceIn("apps/kiosk/src/forms/refund.ts", 6, 13, "  try {", [10, 12]);
const silent = pieceIn(
  "apps/office/src/forms/pay-overtime.ts",
  6,
  8,
  '  await save("pay-overtime", typed).catch(() => undefined);',
  [6, 8],
);
const cleared = pieceIn("apps/kiosk/src/forms/lost-item.ts", 6, 13, "  form.reset();", [6]);
const fixed = pieceIn("apps/crew/src/pages/home.ts", 1, 1, 'export const title = "home";', [1]);
const asked = pieceIn(
  "apps/crew/src/pages/crossing.ts",
  4,
  7,
  "export async function crossingPage(person: Person, crossingId: string) {",
  [5, 6],
);
const newest = pieceIn(
  "apps/office/src/lists/payslips.ts",
  3,
  3,
  'export const list = () => rows("payslips", { newest: "first", most: 50 });',
  [3],
);

const patternsAnswer = {
  kinds: [
    {
      name: "Forms",
      job: "Save what the person typed and say how it went.",
      like: ["apps/*/src/forms/*.ts"],
      except: [],
      ways: [
        wayOf(
          "Says it failed",
          "Nothing closes until it's saved. A failure keeps what was typed and says so.",
          "What you typed is still here",
          told,
        ),
        wayOf(
          "Says it saved anyway",
          "The form closes and says Saved, even when saving failed.",
          ".catch(() => undefined)",
          silent,
        ),
        wayOf(
          "Empties the form first",
          "What was typed is gone before it's saved, so a failure loses it.",
          "form.reset()",
          cleared,
        ),
      ],
      finding: "Three forms say “Saved” when nothing was saved. Overtime is one of them.",
      keep: 1,
      proof: [
        { way: 1, piece: told },
        { way: 2, piece: silent },
      ],
      worth: true,
    },
    {
      name: "Pages",
      job: "Answer with what the address names.",
      like: ["apps/*/src/pages/*.ts"],
      except: [],
      ways: [
        wayOf("Fixed text", "Shows only its own title.", "export const title", fixed),
        {
          ...wayOf(
            "Asks the database",
            "Finds one crossing and answers with it.",
            "crossings.find",
            asked,
          ),
          reason: "It's the only page about one crossing.",
        },
      ],
      finding: "Only the crossing page asks the database. The other 12 answer with fixed text.",
      keep: null,
      proof: [
        { way: 1, piece: fixed },
        { way: 2, piece: asked },
      ],
      worth: false,
    },
    {
      name: "Lists",
      job: "Show the newest rows of one table.",
      like: ["apps/*/src/lists/*.ts"],
      except: [],
      ways: [
        wayOf("Newest 50 first", "Shows the 50 newest rows, and no more.", "most: 50", newest),
      ],
      finding: "Every list stops at 50 rows, and nothing says that there are more.",
      keep: null,
      proof: [{ way: 1, piece: newest }],
      worth: false,
    },
  ],
};

async function patternsFor(prompt: string) {
  if (prompt.includes(`<part>${neverRead}</part>`)) return new Promise<never>(() => undefined);
  return prompt.includes(`<part>${comparedArea}</part>`) ? patternsAnswer : undefined;
}

function answerFor(prompt: string) {
  if (prompt.startsWith("List where a project repeats")) return placesAnswer;
  if (prompt.includes("<part>")) return patternsFor(prompt);
  if (prompt.startsWith("A coding agent made")) {
    return { lines: surprisesOf[titleIn(prompt)] ?? [] };
  }
  return undefined;
}

export const comments = {
  answered: "Why did you replace this line?",
  answer:
    "`console.log` wrote plain text. `log` writes one line of JSON, so an alert can read the route.",
  changedAfter: "I moved the late format too, so please look at the last commit.",
  finished: "Merged in `4f1c2ab`. The crews' page is live.",
  fails: "Can this log how long the answer took?",
  midnight: "What about a crossing that ends after midnight?",
  midnightAnswer: "It counts as night now, until 6 in the morning.",
  settled: "Please keep the status in the log.",
};

const unreviewed = [
  {
    number: 119,
    title: "Give every ticket desk its own route",
    url: "https://example.com/harbor-tickets/pull/119",
    isDraft: false,
    headRefName: "ticket-desks",
    baseRefName: "main",
    createdAt: "2026-01-06T10:00:00Z",
  },
  {
    number: 117,
    title: "Keep every screen in one folder",
    url: "https://example.com/harbor-tickets/pull/117",
    isDraft: true,
    headRefName: "flat-screens",
    baseRefName: "main",
    createdAt: "2026-01-05T10:00:00Z",
  },
];

const deskBuilders: Builder[] = [
  {
    agent: { kind: "t3", threadId: "desk-tests" },
    title: "Fix the desks' tests",
    updatedAt: "2026-01-06T11:00:00.000Z",
  },
  {
    agent: { kind: "t3", threadId: "desk-routes" },
    title: "One route for each desk",
    updatedAt: "2026-01-06T09:00:00.000Z",
  },
];

const failedOnce = new Set<string>();

export const agents = {
  askChecker: async ({ prompt, schema, project }) => {
    const answer = await answerFor(prompt);
    return answer
      ? { checkedBy: "claude", value: schema.parse(answer), problem: null }
      : {
          checkedBy: null,
          value: null,
          problem: "checker_unavailable",
          silentFolder: project.claudeFolder ?? project.codexFolder ?? "~/.claude",
        };
  },
  threads: {
    starter: async ({ repoPath, claudeFolder }) =>
      repoPath.endsWith("ferry-works")
        ? { agent: "claude", model: "claude-opus-5-6", folder: claudeFolder }
        : null,
    start: async () => true,
  },
  listPullRequests: async (root, state) =>
    state === "open" && root.endsWith("harbor-tickets") ? unreviewed : [],
  findBuilders:
    async () =>
    ({ branch }) =>
      branch === "ticket-desks" ? deskBuilders : [],
  deliver: async ({ kind }, text) => {
    if (kind === "copy") return { status: "copy_only" };
    const fails = text.includes(comments.fails) && !failedOnce.has(text);
    failedOnce.add(text);
    return { status: fails ? "failed" : "delivered" };
  },
} satisfies Replacements;

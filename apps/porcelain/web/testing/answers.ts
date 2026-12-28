import type { Citation } from "@porcelain/contracts";
import type { Replacements } from "@porcelain/daemon/start";
import { lines } from "./harbor.ts";

interface Verdict {
  readonly title: string;
  readonly statement: string;
  readonly verdict: "proven" | "doubt";
  readonly why: string;
  readonly citations: readonly Citation[];
}

export const seatClaims: readonly Verdict[] = [
  {
    title: "A slow bank never costs somebody their seat",
    statement: "When a payment fails, checkout keeps the seat held instead of releasing it.",
    verdict: "proven",
    why: "Checkout extends the hold before it charges, and no failed payment releases the seat any more.",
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
    verdict: "proven",
    why: "Each attempt sends the order's id as the idempotency key, and a test counts one charge.",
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
    verdict: "doubt",
    why: "The hold is extended once, before the first attempt. Nothing limits how long the bank can take, so three slow attempts can outlast the two minutes.",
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
    verdict: "proven",
    why: "Every reason a payment can fail has a message, and each one says the seat is safe.",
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
    verdict: "proven",
    why: "The loop returns at once for every reason outside the two that are worth retrying.",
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

export const searchClaims: readonly Verdict[] = [
  {
    title: "A search reads one route",
    statement: "Departures are grouped by route once, and a search looks its route up.",
    verdict: "proven",
    why: "The groups are built when the file loads, and search only reads one of them.",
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
    verdict: "proven",
    why: "The lookup falls back to an empty list.",
    citations: [
      lines("src/search/search.ts", "return routes.get", "return routes.get", "The fallback."),
    ],
  },
];

export const mapsClaims: readonly Verdict[] = [
  {
    title: "The bar matches the map's scale",
    statement: "The label is worked out from the same number that draws the map.",
    verdict: "proven",
    why: "The label multiplies by the constant that sets the scale.",
    citations: [
      lines("src/scale.ts", "export const barLabel", "export const barLabel", "Same constant."),
    ],
  },
];

const every = [...seatClaims, ...searchClaims, ...mapsClaims];

const shaOf = (prompt: string, subject: string) =>
  prompt
    .split("\n")
    .flatMap((line, index, all) => (all[index + 1] === subject ? [line.split(" ")[0]] : []))[0];

const tideAnswer = (prompt: string) => ({
  how: [
    "It takes the harbor's name from the command line and prints one line for each tide. [[f1]]",
    "The tides come from the gauge in that harbor. [[f2]]",
  ],
  why: ["The gauge replaced a forecast that missed storm tides by up to 40 centimeters. [[c1]]"],
  unknown: [],
  commits: [
    { mark: "c1", sha: shaOf(prompt, "Read the tide from the harbor's own gauge"), note: "" },
  ],
  files: [
    { mark: "f1", ...lines("src/main.ts", "const harbor", "}", "Where it starts.") },
    { mark: "f2", ...lines("src/tides.ts", "const response", "return", "One request a day.") },
  ],
});

const groupsOf: readonly (readonly [
  title: string,
  summary: string,
  core: RegExp | undefined,
  repeats?: RegExp,
  supporting?: RegExp,
])[] = [
  [
    "Extract the rate limit into common/limit.ts and call it from every desk",
    "A blocked request now says when to try again. Each desk keeps its own number.",
    /common\/limit\.ts/,
    /routes\//,
    /limit\.test|docs\/limits/,
  ],
  [
    "Log each answer as one line of JSON",
    "The route used to be part of a sentence that nothing could search.",
    /common\/log\.ts|src\/answer/,
  ],
  [
    "Keep the seat while a payment retries",
    "Checkout holds the seat again before it charges, and a failed payment no longer releases it.",
    /hold\.ts|checkout\.ts/,
    undefined,
    /checkout\.test/,
  ],
  [
    "Retry only what a second attempt can fix",
    "Three attempts with one key for the order. A declined card ends the loop.",
    /retry\.ts/,
  ],
  [
    "Say what to do next when a payment fails",
    "One sentence for each reason, and each one says the seat is safe.",
    /messages\.ts/,
  ],
  [
    "Run the tests on every push",
    "The desks had no check of their own.",
    undefined,
    undefined,
    /check\.yml/,
  ],
];

function groupsIn(prompt: string) {
  let folder = "";
  const listed = prompt.split("\n").flatMap((line) => {
    if (/^\S+\/$/.test(line)) folder = line;
    const [, number = "", name = ""] = /^(\d+)\. ([^|]+)/.exec(line) ?? [];
    return number ? [{ number, path: name.includes("such as") ? name : folder + name }] : [];
  });
  const numbers = (wanted: RegExp | undefined) =>
    listed.flatMap(({ number, path }) => (wanted?.test(path) ? [number] : [])).join(", ");
  return {
    groups: groupsOf.map(([title, summary, core, repeats, supporting]) => ({
      title,
      summary,
      core: numbers(core),
      repeats: numbers(repeats),
      supporting: numbers(supporting),
    })),
  };
}

function answerFor(prompt: string) {
  if (prompt.startsWith("Group the files")) return groupsIn(prompt);
  const claim = every.find(({ title }) => prompt.includes(`The claim: ${title}.`));
  if (claim) return claim;
  if (!prompt.startsWith("Answer a question")) return undefined;
  if (prompt.includes("harbor's own gauge")) return tideAnswer(prompt);
  return {
    how: [
      "Checkout holds the seat for two more minutes, then charges the card up to three times. [[f1]]",
      "A declined card ends the loop at once. [[f2]]",
    ],
    why: [
      "People lost their seat when the bank was slow, because a failed payment released it. [[c1]]",
      "Five attempts made some banks block the card, and three cover every timeout in a month of logs. [[c2]]",
    ],
    unknown: ["Nothing says why the hold is two minutes and not longer."],
    commits: [
      { mark: "c1", sha: shaOf(prompt, "Hold the seat while the payment retries"), note: "" },
      { mark: "c2", sha: shaOf(prompt, "Retry only what a second attempt can fix"), note: "" },
    ],
    files: [
      { mark: "f1", ...seatClaims[0]!.citations[0]! },
      { mark: "f2", ...seatClaims[4]!.citations[1]! },
    ],
  };
}

export const agents = {
  askChecker: async ({ prompt, schema }) => {
    const answer = answerFor(prompt);
    return answer
      ? { checkedBy: "claude", value: schema.parse(answer), problem: null }
      : { checkedBy: null, value: null, problem: "checker_unavailable" };
  },
  deliver: async () => "delivered",
} satisfies Replacements;

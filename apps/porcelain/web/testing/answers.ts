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

interface Part {
  readonly title: string;
  readonly summary: string;
  readonly core?: RegExp;
  readonly repeats?: RegExp;
}

interface Grouped extends Part {
  readonly sections?: readonly Part[];
  readonly supporting?: RegExp;
  readonly evidence?: RegExp;
}

const groupsOf: readonly Grouped[] = [
  {
    title: "Give each screen its own folder and open it only when it's needed",
    summary:
      "Before, nine screens shared one folder and all loaded at the start. Now each has its folder and loads when somebody opens it.",
    core: /src\/app\.ts/,
    repeats: /src\/features\//,
    supporting: /screens\.test|pier\.test|docs\/screens/,
    sections: [
      {
        title: "Keep the chosen pier after a restart",
        summary:
          "The choice lived in memory. Now it's in a file, and the first pier is the default.",
        core: /src\/session|pier\/pier\.ts/,
      },
      { title: "Load the screen when a menu item opens", summary: "", repeats: /src\/menu\// },
      { title: "Import from the new folders", summary: "", repeats: /src\/links\// },
    ],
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
    evidence: /Paying while the bank is slow/,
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
    evidence: /What people read/,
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

const stories: Readonly<Record<string, { why: string; now: string }>> = {
  "One rate limit for every ticket desk": {
    why: "Each desk counted requests in its own way, so a busy one could still slow the others down.",
    now: "Every desk uses the same limit, and somebody who is stopped learns when to try again.",
  },
  "Give each screen its own folder": {
    why: "All nine screens loaded at the start, even the ones nobody opened.",
    now: "The app opens sooner, and it remembers the pier somebody chose.",
  },
};

function storyFor(prompt: string) {
  return stories[titleIn(prompt)] ?? { why: "", now: "" };
}

const surprisesOf: Readonly<Record<string, readonly unknown[]>> = {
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
  ],
  "One rate limit for every ticket desk": [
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

const titleIn = (prompt: string) => /^The change: (.+)$/m.exec(prompt)?.[1] ?? "";

function groupsIn(prompt: string) {
  const [files = "", shown = ""] = prompt.split("The videos, pictures and numbers");
  const numbersIn = (list: string, entry: RegExp) => {
    let folder = "";
    return list.split("\n").flatMap((line) => {
      if (/^\S+\/$/.test(line)) folder = line;
      const [, number = "", name = ""] = entry.exec(line) ?? [];
      return number ? [{ number, name: name.includes("such as") ? name : folder + name }] : [];
    });
  };
  const listed = numbersIn(files, /^(\d+)\. ([^|]+)/);
  const media = numbersIn(shown, /^(\d+)\. (.+)/);
  const numbers = (list: typeof listed, wanted: RegExp | undefined) =>
    list.flatMap(({ number, name }) => (wanted?.test(name) ? [number] : [])).join(", ");
  const part = ({ title, summary, core, repeats }: Part) => ({
    title,
    summary,
    core: numbers(listed, core),
    repeats: numbers(listed, repeats),
  });
  return {
    ...storyFor(prompt),
    groups: groupsOf.map(({ sections = [], supporting, evidence, ...group }) => ({
      ...part(group),
      sections: sections.map(part),
      supporting: numbers(listed, supporting),
      evidence: numbers(media, evidence),
    })),
  };
}

export const asked = {
  slowBank: "What happens to the seat when the bank is slow?",
  desks: "Where are the departures kept?",
  unanswered: "How many people buy a ticket each day?",
};

const failedQuestions = new Set<string>();

function answerTo(prompt: string) {
  const question = /^The question: (.+)$/m.exec(prompt)?.[1] ?? "";
  if (question === asked.unanswered && !failedQuestions.has(question)) {
    failedQuestions.add(question);
    return undefined;
  }
  const cite = (...place: Parameters<typeof lines>) => {
    const { excerpt, ...cited } = lines(...place);
    return { ...cited, firstLine: excerpt.split("\n")[0] ?? "" };
  };
  const commit = (subject: string, note: string) => {
    const before = prompt.slice(0, prompt.indexOf(`\n${subject}\n`));
    const [sha = ""] = before.slice(before.lastIndexOf("\n") + 1).split(" ");
    return { sha, note };
  };
  if (question === asked.slowBank) {
    return {
      answer:
        "The seat stays held for two more minutes while the payment is tried up to three times. If the bank still doesn't answer, the person is told to try again and keeps the seat.",
      places: [
        cite(
          "src/checkout/checkout.ts",
          "if (!(await keepSeatForPayment",
          "  }",
          "Holds the seat before the card is charged.",
        ),
        cite(
          "src/payments/retry.ts",
          "for (let attempt = 1",
          "  }",
          "Tries the payment up to three times.",
        ),
      ],
      commits: [
        commit(
          "Hold the seat while the payment retries",
          "Says that slow banks cost people their seats.",
        ),
      ],
    };
  }
  if (question === asked.desks) {
    return {
      answer: "They are in one file, which every search reads.",
      places: [
        cite(
          "src/search/departures.ts",
          "export const departures",
          "export const departures",
          "The list itself.",
        ),
      ],
      commits: [],
    };
  }
  return { answer: "Nothing in the code or its history says that.", places: [], commits: [] };
}

function answerFor(prompt: string) {
  if (prompt.startsWith("Answer a question")) return answerTo(prompt);
  if (prompt.startsWith("Group the files")) return groupsIn(prompt);
  if (prompt.startsWith("A coding agent made"))
    return { lines: surprisesOf[titleIn(prompt)] ?? [] };
  return every.find(({ title }) => prompt.includes(`The claim: ${title}.`));
}

export const comments = {
  answered: "Why did you replace this line?",
  answer:
    "`console.log` wrote plain text. `log` writes one line of JSON, so an alert can read the route.",
  fails: "Can this log how long the answer took?",
  settled: "Please keep the status in the log.",
};

const failedOnce = new Set<string>();

export const agents = {
  askChecker: async ({ prompt, schema }) => {
    const answer = answerFor(prompt);
    return answer
      ? { checkedBy: "claude", value: schema.parse(answer), problem: null }
      : { checkedBy: null, value: null, problem: "checker_unavailable" };
  },
  deliver: async (_target, text) => {
    const fails = text.includes(comments.fails) && !failedOnce.has(text);
    failedOnce.add(text);
    return { status: fails ? "failed" : "delivered" };
  },
} satisfies Replacements;

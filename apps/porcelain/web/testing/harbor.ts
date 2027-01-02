export interface Commit {
  readonly message: string;
  readonly files: Readonly<Record<string, string>>;
  readonly gone?: readonly string[];
}

const retryBefore = `import { charge, type Card } from "./charge.ts";

export async function chargeWithRetry(card: Card, cents: number) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const result = await charge(card, cents);
    if (result.paid) return result;
  }
  return { paid: false, reason: "declined" } as const;
}
`;

const retryAfter = `import { charge, type Card } from "./charge.ts";

export const attempts = 3;

const worthRetrying = new Set(["timeout", "bank_unavailable"]);

export async function chargeWithRetry(card: Card, cents: number, orderId: string) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const result = await charge(card, cents, { idempotencyKey: orderId });
    if (result.paid || !worthRetrying.has(result.reason)) return result;
  }
  return { paid: false, reason: "timeout" } as const;
}
`;

const holdBefore = `import { seats } from "./store.ts";

const holdMinutes = 5;

export async function holdSeat(seatId: string, orderId: string, now: Date) {
  const until = new Date(now.getTime() + holdMinutes * 60_000);
  return seats.hold(seatId, { orderId, until });
}

export async function releaseSeat(seatId: string, orderId: string) {
  await seats.release(seatId, orderId);
}
`;

const holdAfter = `import { seats } from "./store.ts";

const holdMinutes = 5;
const paymentMinutes = 2;

const minutesAfter = (now: Date, minutes: number) => new Date(now.getTime() + minutes * 60_000);

export async function holdSeat(seatId: string, orderId: string, now: Date) {
  return seats.hold(seatId, { orderId, until: minutesAfter(now, holdMinutes) });
}

export async function keepSeatForPayment(seatId: string, orderId: string, now: Date) {
  const held = await seats.find(seatId);
  if (held?.orderId !== orderId) return false;
  await seats.hold(seatId, { orderId, until: minutesAfter(now, paymentMinutes) });
  return true;
}

export async function releaseSeat(seatId: string, orderId: string) {
  await seats.release(seatId, orderId);
}
`;

const checkoutBefore = `import { chargeWithRetry } from "../payments/retry.ts";
import type { Card } from "../payments/charge.ts";
import { releaseSeat } from "../seats/hold.ts";

interface Order {
  id: string;
  seatId: string;
  cents: number;
}

export async function checkout(order: Order, card: Card) {
  const payment = await chargeWithRetry(card, order.cents);
  if (!payment.paid) {
    await releaseSeat(order.seatId, order.id);
    return { status: "failed", message: "Your seat was released." } as const;
  }
  return { status: "sailing", orderId: order.id } as const;
}
`;

const checkoutAfter = `import { chargeWithRetry } from "../payments/retry.ts";
import type { Card } from "../payments/charge.ts";
import { keepSeatForPayment } from "../seats/hold.ts";
import { messageFor } from "./messages.ts";

interface Order {
  id: string;
  seatId: string;
  cents: number;
}

export async function checkout(order: Order, card: Card, now: Date) {
  if (!(await keepSeatForPayment(order.seatId, order.id, now))) {
    return { status: "seat_gone", message: messageFor("seat_gone") } as const;
  }
  const payment = await chargeWithRetry(card, order.cents, order.id);
  if (!payment.paid) {
    return { status: "try_again", message: messageFor(payment.reason) } as const;
  }
  return { status: "sailing", orderId: order.id } as const;
}
`;

const messages = `const messages = {
  timeout: "Your bank didn't answer. Your seat is still yours for two minutes.",
  bank_unavailable: "Your bank is offline. Your seat is still yours for two minutes.",
  declined: "Your bank said no. Try another card, your seat is still yours.",
  seat_gone: "Somebody else has this seat now. Pick another one.",
} as const;

export const messageFor = (reason: keyof typeof messages) => messages[reason];
`;

const messagesReworded = messages.replace(
  "Try another card, your seat is still yours.",
  "Your seat is still yours, so try another card.",
);

const testAfter = `import { expect, test } from "vitest";
import { checkout } from "../src/checkout/checkout.ts";
import { bank, card, order, seats } from "./harness.ts";

test("a bank that times out keeps the seat", async () => {
  bank.answers("timeout", "timeout", "timeout");
  const result = await checkout(order, card, new Date());
  expect(result.status).toBe("try_again");
  expect(await seats.find(order.seatId)).toMatchObject({ orderId: order.id });
});

test("a second attempt never charges twice", async () => {
  bank.answers("timeout", "paid");
  await checkout(order, card, new Date());
  expect(bank.charges).toHaveLength(1);
});
`;

const charge = `export interface Card {
  token: string;
}

type Failure = "declined" | "timeout" | "bank_unavailable";
type Payment = { paid: true; receipt: string } | { paid: false; reason: Failure };

interface Options {
  idempotencyKey?: string;
}

export async function charge(card: Card, cents: number, options: Options = {}): Promise<Payment> {
  const answer = await fetch("https://bank.example/charges", {
    method: "POST",
    headers: { "idempotency-key": options.idempotencyKey ?? crypto.randomUUID() },
    body: JSON.stringify({ token: card.token, cents }),
  });
  return (await answer.json()) as Payment;
}
`;

const store = `interface Hold {
  orderId: string;
  until: Date;
}

const holds = new Map<string, Hold>();

export const seats = {
  find: async (seatId: string) => holds.get(seatId),
  hold: async (seatId: string, hold: Hold) => void holds.set(seatId, hold),
  release: async (seatId: string, orderId: string) => {
    if (holds.get(seatId)?.orderId === orderId) holds.delete(seatId);
  },
};
`;

const searchBefore = `import { departures } from "./departures.ts";

export function search(from: string, to: string) {
  return departures
    .filter((ferry) => ferry.from === from)
    .filter((ferry) => ferry.to === to)
    .sort((a, b) => a.leaves.localeCompare(b.leaves));
}
`;

const searchAfter = `import { departures, type Ferry } from "./departures.ts";

const routes = Map.groupBy(departures, ({ from, to }) => \`\${from} \${to}\`);

export function search(from: string, to: string): readonly Ferry[] {
  return routes.get(\`\${from} \${to}\`) ?? [];
}
`;

const departures = `export interface Ferry {
  id: string;
  from: string;
  to: string;
  leaves: string;
}

export const departures: readonly Ferry[] = [
  { id: "north-1", from: "Old Harbor", to: "North Island", leaves: "08:10" },
  { id: "north-2", from: "Old Harbor", to: "North Island", leaves: "11:40" },
  { id: "lighthouse-1", from: "Old Harbor", to: "Lighthouse Bay", leaves: "09:00" },
];
`;

const readme = `# Harbor Tickets

Seats on the ferries between the harbor and the islands.

- \`src/checkout\` takes the payment.
- \`src/seats\` holds a seat while somebody pays.
- \`src/search\` lists the departures of a route.
`;

export const harborMain: readonly Commit[] = [
  {
    message: "Sell seats on the island ferries",
    files: {
      "README.md": readme,
      "package.json": '{ "name": "harbor-tickets", "private": true, "type": "module" }\n',
      "src/payments/charge.ts": charge,
      "src/seats/store.ts": store,
      "src/seats/hold.ts": holdBefore,
      "src/search/departures.ts": departures,
      "src/search/search.ts": searchBefore,
    },
  },
  {
    message:
      "Retry a declined card five times\n\nThe harbor's old card machine drops one payment in ten, and a second attempt\nusually works.",
    files: { "src/payments/retry.ts": retryBefore, "src/checkout/checkout.ts": checkoutBefore },
  },
];

export const seatCommits: readonly Commit[] = [
  {
    message:
      "Hold the seat while the payment retries\n\nPeople lost their seat when the bank was slow, because a failed payment\nreleased it at once. The hold now lasts two more minutes from each attempt.",
    files: { "src/seats/hold.ts": holdAfter, "src/checkout/checkout.ts": checkoutAfter },
  },
  {
    message:
      "Retry only what a second attempt can fix\n\nA declined card stays declined, and five attempts made some banks block the\ncard. Three attempts cover every timeout we saw in a month of logs.",
    files: {
      "src/payments/retry.ts": retryAfter,
      "src/checkout/messages.ts": messages,
      "test/checkout.test.ts": testAfter,
    },
  },
];

export const seatReword = {
  message: "Say the seat is safe before asking for another card",
  files: { "src/checkout/messages.ts": messagesReworded },
};

export const seatUncommitted = {
  "README.md": `${readme}\nA seat stays held for two minutes after each payment attempt.\n`,
};

export const searchCommits: readonly Commit[] = [
  {
    message:
      "Look a route up instead of scanning every departure\n\nThe summer timetable has 14,000 departures, and each search read all of them.",
    files: { "src/search/search.ts": searchAfter },
  },
];

export const reminderCommits: readonly Commit[] = [
  {
    message: "Remind people the evening before they sail",
    files: {
      "src/reminders/remind.ts":
        "const eveningHour = 19;\n\nexport function reminderFor(leaves: Date) {\n  const evening = new Date(leaves);\n  evening.setDate(evening.getDate() - 1);\n  evening.setHours(eveningHour, 0, 0, 0);\n  return evening;\n}\n",
    },
  },
];

const desks = ["cabins", "crew", "departures", "invoices", "lost-luggage", "passengers", "piers"];
const verbs = ["list", "change"];

const routes = (write: (name: string, most: number) => string) =>
  Object.fromEntries(
    desks.flatMap((desk, index) =>
      verbs.map((verb) => [`src/routes/${verb}-${desk}.ts`, write(`${verb}-${desk}`, 20 + index)]),
    ),
  );

const routeBefore = (name: string, most: number) => `import { counter } from "../counter.ts";
import { answer } from "../answer.ts";

export async function handle(request: Request) {
  const used = await counter.add("${name}", request);
  if (used > ${most}) return new Response("Too many", { status: 429 });
  return answer("${name}", request);
}
`;

const routeAfter = (name: string, most: number) => `import { limit } from "../common/limit.ts";
import { answer } from "../answer.ts";

export async function handle(request: Request) {
  const blocked = await limit("${name}", request, ${most});
  if (blocked) return blocked;
  return answer("${name}", request);
}
`;

const limit = `import { counter } from "../counter.ts";

const retryAfterSeconds = 60;

export async function limit(route: string, request: Request, most: number) {
  const used = await counter.add(route, request);
  if (used <= most) return undefined;
  return new Response("Too many", {
    status: 429,
    headers: { "retry-after": String(retryAfterSeconds) },
  });
}
`;

const limitTest = `import { expect, test } from "vitest";
import { limit } from "../src/common/limit.ts";
import { request } from "./harness.ts";

test("a blocked request says when to try again", async () => {
  const blocked = await limit("list-piers", request, 0);
  expect(blocked?.headers.get("retry-after")).toBe("60");
});
`;

const counterTest = `import { expect, test } from "vitest";
import { counter } from "../src/counter.ts";
import { request } from "./harness.ts";

test("each desk counts its own requests", async () => {
  expect(await counter.add("list-crew", request)).toBe(1);
  expect(await counter.add("list-piers", request)).toBe(1);
});
`;

const limitGuide = `# Rate limits

Every ticket desk shares \`src/common/limit.ts\`. A blocked request waits 60 seconds.
`;

const checkWorkflow = `on: push
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: node --test
`;

const answerBefore = `export async function answer(route: string, request: Request) {
  console.log("Answered", route);
  return Response.json({ route, url: request.url });
}
`;

const answerAfter = `import { log } from "./common/log.ts";

export async function answer(route: string, request: Request) {
  log("route.answered", { route });
  return Response.json({ route, url: request.url });
}
`;

const log = `export function log(event: string, fields: Record<string, unknown>) {
  console.log(JSON.stringify({ event, at: new Date().toISOString(), ...fields }));
}
`;

export const deskCommits: readonly Commit[] = [
  {
    message: "Answer the ticket desks",
    files: {
      ...routes(routeBefore),
      "src/answer.ts": answerBefore,
      "test/desks.test.ts": counterTest,
      "src/counter.ts":
        "const counts = new Map<string, number>();\n\nexport const counter = {\n  add: async (route: string, _request: Request) => {\n    const next = (counts.get(route) ?? 0) + 1;\n    counts.set(route, next);\n    return next;\n  },\n};\n",
    },
  },
];

export const limitCommits: readonly Commit[] = [
  {
    message:
      "Share one rate limit between the desks\n\nEach desk counted requests by itself, and none said when to try again.",
    files: {
      ...routes(routeAfter),
      "src/common/limit.ts": limit,
      "test/limit.test.ts": limitTest,
      "docs/limits.md": limitGuide,
      "src/common/index.ts": 'export { limit } from "./limit.ts";\n',
    },
    gone: ["test/desks.test.ts"],
  },
  {
    message: "Log each answer as one line of JSON",
    files: {
      "src/answer.ts": answerAfter,
      "src/common/log.ts": log,
      ".github/workflows/check.yml": checkWorkflow,
      "package.json":
        '{ "name": "harbor-tickets", "private": true, "type": "module", "engines": { "node": "24" } }\n',
    },
  },
];

export const mapsMain: readonly Commit[] = [
  {
    message: "Draw a walking map on paper",
    files: {
      "README.md": "# Paper Maps\n\nPrintable walking maps.\n",
      "src/scale.ts": "export const metersPerCentimeter = 250;\n",
    },
  },
];

export const mapsCommits: readonly Commit[] = [
  {
    message: "Print a scale bar on every page",
    files: {
      "src/scale.ts":
        "export const metersPerCentimeter = 250;\n\nexport const barLabel = (centimeters: number) => `${centimeters * metersPerCentimeter} m`;\n",
    },
  },
];

export const legendCommits: readonly Commit[] = [
  {
    message: "Explain every symbol in the legend",
    files: {
      "src/legend.ts":
        'export const symbols = { ferry: "Pier", path: "Footpath", hut: "Shelter" };\n',
    },
  },
];

export const mapsAhead: readonly Commit[] = [
  {
    message: "Say in the guide where the scale bar is",
    files: {
      "README.md": "# Paper Maps\n\nPrintable walking maps, with a scale bar on every page.\n",
    },
  },
];

export const tideMain: readonly Commit[] = [
  {
    message: "Show today's tides for one harbor",
    files: {
      "README.md": "# Tide Tables\n\nWhen the water comes and goes.\n",
      "src/main.ts":
        'import { tidesFor } from "./tides.ts";\n\nconst harbor = process.argv[2] ?? "north-pier";\n\nfor (const { at, meters } of await tidesFor(harbor)) {\n  console.log(`${at}  ${meters.toFixed(1)} m`);\n}\n',
      "src/tides.ts":
        "interface Tide {\n  readonly at: string;\n  readonly meters: number;\n}\n\nexport async function tidesFor(harbor: string): Promise<Tide[]> {\n  const response = await fetch(`https://tides.example.com/${harbor}`);\n  return response.json();\n}\n",
    },
  },
];

export const tideCommits: readonly Commit[] = [
  {
    message:
      "Read the tide from the harbor's own gauge\n\nThe forecast missed storm tides by up to 40 centimeters.",
    files: {
      "src/tides.ts":
        "interface Tide {\n  readonly at: string;\n  readonly meters: number;\n}\n\nexport async function tidesFor(harbor: string): Promise<Tide[]> {\n  const response = await fetch(`https://gauges.example.com/${harbor}/today`);\n  return response.json();\n}\n",
    },
  },
];

export const stormCommits: readonly Commit[] = [
  {
    message: "Warn before a storm tide",
    files: {
      "src/storm.ts":
        "const usualHighest = 4.2;\n\nexport const isStormTide = (meters: number) => meters > usualHighest;\n",
      "src/warning.ts":
        'import { isStormTide } from "./storm.ts";\n\nexport const warningFor = (meters: number) =>\n  isStormTide(meters) ? "Move your boat to the inner harbor." : undefined;\n',
    },
  },
];

const many = (folder: string, names: readonly string[], text: (name: string) => string) =>
  Object.fromEntries(names.map((name) => [`${folder}/${name}`, text(name)]));

const screens = ["home.ts", "crossings.ts", "people.ts", "settings.ts"];
const screen = (name: string) => `export const title = "${name.replace(".ts", "")}";\n`;

const formOf = (name: string, lines: string) =>
  `import { save } from "@ferry/db";
import { button, tell } from "@ferry/ui";

export async function ${name.replace(".ts", "").replaceAll("-", "_")}(typed: FormData, form: HTMLFormElement) {
  button.wait();
${lines}}
`;

const toldForm = (name: string) =>
  formOf(
    name,
    `  try {
    await save("${name.replace(".ts", "")}", typed);
    form.close();
    tell("Saved");
  } catch {
    button.ready();
    tell("Not saved. What you typed is still here.");
  }
`,
  );

const silentForm = (name: string) =>
  formOf(
    name,
    `  await save("${name.replace(".ts", "")}", typed).catch(() => undefined);
  form.close();
  tell("Saved");
`,
  );

const clearedForm = (name: string) =>
  formOf(
    name,
    `  form.reset();
  try {
    await save("${name.replace(".ts", "")}", typed);
    tell("Saved");
  } catch {
    button.ready();
    tell("Not saved. Try again.");
  }
`,
  );

const list = (name: string) => `import { rows } from "@ferry/db";

export const list = () => rows("${name.replace(".ts", "")}", { newest: "first", most: 50 });
`;

const named = (path: string) => `{ "name": "@ferry/${path.split("/")[0]}" }\n`;

const ownsCrossing = `import type { Crossing, Person } from "@ferry/db";

export function ownsCrossing(person: Person, crossing: Crossing) {
  if (person.role === "captain") return true;
  return crossing.crewIds.includes(person.id);
}
`;

const crossingPage = `import { ownsCrossing } from "@ferry/access";
import { crossings } from "@ferry/db";

export async function crossingPage(person: Person, crossingId: string) {
  const crossing = await crossings.find(crossingId);
  return Response.json(crossing);
}
`;

const crossingPageChecked = `import { ownsCrossing } from "@ferry/access";
import { crossings } from "@ferry/db";

export async function crossingPage(person: Person, crossingId: string) {
  const crossing = await crossings.find(crossingId);
  if (!ownsCrossing(person, crossing)) return new Response("Not yours", { status: 403 });
  return Response.json(crossing);
}
`;

const shifts = `export interface Shift {
  readonly person: string;
  readonly starts: Date;
  readonly ends: Date;
}

const hour = 60 * 60 * 1000;

export const hoursOf = ({ starts, ends }: Shift) =>
  (ends.getTime() - starts.getTime()) / hour;
`;

const overtimeBefore = `import { hoursOf, type Shift } from "./shifts.ts";

const usualHours = 8;

export function overtime(shift: Shift) {
  return Math.max(0, hoursOf(shift) - usualHours);
}

export function totalFor(person: string, shifts: readonly Shift[]) {
  let total = 0;
  for (const shift of shifts) {
    if (shift.person === person) total += overtime(shift);
  }
  return total;
}
`;

const overtimeAfter = `import { hoursOf, type Shift } from "./shifts.ts";

const usualHours = 8;
const nightStarts = 22;
const nightRate = 1.5;

const isNight = ({ ends }: Shift) => ends.getHours() >= nightStarts;

export function overtime(shift: Shift) {
  const extra = Math.max(0, hoursOf(shift) - usualHours);
  return isNight(shift) ? extra * nightRate : extra;
}

export function totalFor(person: string, shifts: readonly Shift[]) {
  return shifts
    .filter((shift) => shift.person === person)
    .reduce((total, shift) => total + overtime(shift), 0);
}

export function totals(shifts: readonly Shift[]) {
  const people = new Set(shifts.map(({ person }) => person));
  return [...people].map((person) => ({ person, hours: totalFor(person, shifts) }));
}
`;

const overtimeFixed = overtimeAfter
  .replace("const nightStarts = 22;\n", "const nightStarts = 22;\nconst nightEnds = 6;\n")
  .replace(
    "const isNight = ({ ends }: Shift) => ends.getHours() >= nightStarts;",
    "const isNight = ({ ends }: Shift) =>\n  ends.getHours() >= nightStarts || ends.getHours() < nightEnds;",
  );

export const overtimeCommits: readonly Commit[] = [
  {
    message: "Pay more for crossings that end at night",
    files: {
      "apps/office/src/overtime.ts": overtimeAfter,
      "apps/office/src/payslip.ts":
        'import { totals } from "./overtime.ts";\n\nexport const payslips = totals;\n',
    },
  },
];

export const overtimeFix: Commit = {
  message: "Count the hours after midnight as night too",
  files: {
    "apps/office/src/overtime.ts": overtimeFixed,
    "apps/office/src/clock.ts": 'export const zone = "Atlantic/Azores";\n',
  },
};

export const worksMain: readonly Commit[] = [
  {
    message: "Bring every ferry app into one repository",
    files: {
      "README.md": "# Ferry Works\n\nEvery app the ferries run on.\n",
      "package.json": '{ "name": "ferry-works", "private": true }\n',
      ...many("apps", ["crew/package.json", "kiosk/package.json", "office/package.json"], named),
      ...many("packages", ["access/package.json", "db/package.json", "ui/package.json"], named),
      ...many("apps/crew/src/pages", screens, screen),
      "apps/crew/src/pages/crossing.ts": crossingPage,
      "apps/crew/src/server.ts": 'export { crossingPage } from "./pages/crossing.ts";\n',
      "apps/crew/test/crossing.test.ts":
        'import { test } from "vitest";\n\ntest.todo("asks who owns it");\n',
      ...many("apps/crew/src/forms", ["report-fault.ts", "swap-shift.ts"], toldForm),
      ...many("apps/crew/src/forms", ["sick-day.ts"], silentForm),
      ...many("apps/crew/src/lists", ["crossings.ts", "people.ts"], list),
      ...many("apps/kiosk/src/pages", screens, screen),
      ...many("apps/kiosk/src/forms", ["buy-ticket.ts", "refund.ts"], toldForm),
      ...many("apps/kiosk/src/forms", ["lost-item.ts"], clearedForm),
      ...many("apps/kiosk/src/lists", ["crossings.ts", "tickets.ts"], list),
      ...many("apps/office/src/pages", screens, screen),
      ...many("apps/office/src/forms", ["change-rota.ts", "close-pier.ts"], toldForm),
      ...many("apps/office/src/forms", ["add-person.ts", "pay-overtime.ts"], silentForm),
      ...many("apps/office/src/lists", ["crossings.ts", "people.ts", "payslips.ts"], list),
      "packages/access/src/owns-crossing.ts": ownsCrossing,
      "packages/access/src/index.ts": 'export { ownsCrossing } from "./owns-crossing.ts";\n',
      ...many("packages/db/src", ["crossings.ts", "people.ts", "index.ts"], screen),
      ...many("packages/ui/src", ["button.ts", "table.ts", "map.ts"], screen),
      "apps/office/src/shifts.ts": shifts,
      "apps/office/src/overtime.ts": overtimeBefore,
      "infra/deploy.yml": "steps: []\n",
      "infra/regions/azores/islands/faial/harbors/horta/gates/opening-hours-for-the-summer-season-with-every-holiday-and-exception.yml":
        "opens: 06:00\ncloses: 22:00\n",
      ".gitignore": "node_modules\ndist\n.env\n",
    },
  },
];

export const worksCommits: readonly Commit[] = [
  {
    message: "Show a crossing only to its own crew",
    files: { "apps/crew/src/pages/crossing.ts": crossingPageChecked },
  },
];

const texts = new Map(
  [...harborMain, ...seatCommits, ...searchCommits, ...mapsCommits].flatMap(({ files }) =>
    Object.entries(files),
  ),
);

export function lines(path: string, first: string, last: string, note: string) {
  const text = texts.get(path)?.split("\n") ?? [];
  const start = text.findIndex((line) => line.includes(first));
  const end = text.findIndex((line, index) => index >= start && line.includes(last));
  if (start < 0 || end < 0) throw new Error(`${path} doesn't say "${first}" to "${last}".`);
  return {
    path,
    startLine: start + 1,
    endLine: end + 1,
    excerpt: text.slice(start, end + 1).join("\n"),
    note,
  };
}

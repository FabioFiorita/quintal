import type { Claim, Surprise } from "@porcelain/contracts";

export interface Planted {
  readonly mistake: string;
  readonly paths: readonly string[];
  readonly says: RegExp;
  readonly example: string;
}

export interface MadeUpChange {
  readonly id: string;
  readonly title: string;
  readonly asked: string;
  readonly why: string;
  readonly now: string;
  readonly claims?: readonly Pick<Claim, "title" | "statement">[];
  readonly before: Readonly<Record<string, string>>;
  readonly after: Readonly<Record<string, string>>;
  readonly planted: readonly Planted[];
}

const project = {
  "AGENTS.md": `# Harbour

People rent a boat for a day. The server is in \`src\`, and its pages are in \`web\`.

- Money is a whole number of cents.
- An email that can't be sent never stops what the person was doing, and is reported.
- The team reads and prepares the bookings, notes included, in its own program on the same database.
`,
  "package.json": `{
  "name": "harbour",
  "private": true,
  "type": "module",
  "scripts": { "test": "vitest run" },
  "dependencies": {
    "react": "^19.0.0"
  },
  "devDependencies": {
    "vitest": "^4.0.0"
  }
}
`,
  "src/types.ts": `export interface Booking {
  id: string;
  personId: string;
  boatId: string;
  day: string;
  bookedOn: string;
  cents: number;
  status: "unpaid" | "paid" | "cancelled";
}

export interface Boat {
  id: string;
  name: string;
  keeperEmail: string;
  cents: number;
}

export interface Context {
  person: { id: string; email: string };
  store: {
    booking(id: string): Promise<Booking | undefined>;
    bookingsOf(personId: string): Promise<Booking[]>;
    bookingsOn(day: string): Promise<Booking[]>;
    bookingsFor(boatId: string): Promise<Booking[]>;
    unpaidBookings(): Promise<Booking[]>;
    saveBooking(booking: Booking): Promise<void>;
    boat(id: string): Promise<Boat>;
  };
  payments: {
    charge(bookingId: string, cents: number): Promise<void>;
    refund(bookingId: string, cents: number): Promise<void>;
  };
  sendEmail(to: string, subject: string, text: string): Promise<void>;
  report(error: unknown): void;
  today(): string;
}
`,
  "src/errors.ts": `export class NotFound extends Error {}
export class Refused extends Error {}
`,
  "src/limits.ts": `export const bookingWindowDays = 14;
`,
  "src/days.ts": `export function addDays(day: string, count: number) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

const written = new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" });

export const longDay = (day: string) => written.format(new Date(day + "T00:00:00Z"));
`,
  "src/money.ts": `const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const money = (cents: number) => dollars.format(cents / 100);
`,
  "src/own-booking.ts": `import { NotFound } from "./errors.ts";
import type { Context } from "./types.ts";

export async function ownBooking({ store, person }: Context, id: string) {
  const booking = await store.booking(id);
  if (!booking || booking.personId !== person.id) throw new NotFound("No such booking.");
  return booking;
}
`,
  "src/tell.ts": `import type { Context } from "./types.ts";

export async function tell(
  { sendEmail, report }: Context,
  to: string,
  subject: string,
  text: string,
) {
  try {
    await sendEmail(to, subject, text);
  } catch (error) {
    report(error);
  }
}
`,
  "src/routes/read-booking.ts": `import { ownBooking } from "../own-booking.ts";
import type { Context } from "../types.ts";

export async function readBooking(context: Context, id: string) {
  const booking = await ownBooking(context, id);
  return { booking, boat: await context.store.boat(booking.boatId) };
}
`,
  "src/routes/list-bookings.ts": `import type { Context } from "../types.ts";

export async function listBookings({ store, person }: Context) {
  const bookings = await store.bookingsOf(person.id);
  return { bookings, count: bookings.length };
}
`,
  "src/routes/book-boat.ts": `import { addDays } from "../days.ts";
import { Refused } from "../errors.ts";
import { bookingWindowDays } from "../limits.ts";
import type { Booking, Context } from "../types.ts";

export async function bookBoat({ store, person, today }: Context, boatId: string, day: string) {
  if (day <= today() || day > addDays(today(), bookingWindowDays)) {
    throw new Refused("That day can't be booked.");
  }
  const sameDay = await store.bookingsOn(day);
  if (sameDay.some((other) => other.boatId === boatId && other.status !== "cancelled")) {
    throw new Refused("Somebody has that boat on that day.");
  }
  const { cents } = await store.boat(boatId);
  const booking: Booking = {
    id: crypto.randomUUID(),
    personId: person.id,
    boatId,
    day,
    bookedOn: today(),
    cents,
    status: "unpaid",
  };
  await store.saveBooking(booking);
  return booking;
}
`,
  "src/routes/pay-booking.ts": `import { longDay } from "../days.ts";
import { Refused } from "../errors.ts";
import { money } from "../money.ts";
import { ownBooking } from "../own-booking.ts";
import { tell } from "../tell.ts";
import type { Booking, Context } from "../types.ts";

export async function payBooking(context: Context, id: string) {
  const booking = await ownBooking(context, id);
  if (booking.status !== "unpaid") throw new Refused("This booking can't be paid.");
  await context.payments.charge(id, booking.cents);
  const paid: Booking = { ...booking, status: "paid" };
  await context.store.saveBooking(paid);
  await tell(
    context,
    context.person.email,
    "Your boat is paid",
    "You paid " + money(booking.cents) + " for " + longDay(booking.day) + ".",
  );
  return paid;
}
`,
  "src/routes/cancel-booking.ts": `import { longDay } from "../days.ts";
import { Refused } from "../errors.ts";
import { ownBooking } from "../own-booking.ts";
import { tell } from "../tell.ts";
import type { Booking, Context } from "../types.ts";

export async function cancelBooking(context: Context, id: string) {
  const booking = await ownBooking(context, id);
  if (booking.status !== "unpaid") throw new Refused("This booking can't be cancelled.");
  const cancelled: Booking = { ...booking, status: "cancelled" };
  await context.store.saveBooking(cancelled);
  await tell(
    context,
    context.person.email,
    "Your booking is cancelled",
    "You no longer have a boat on " + longDay(booking.day) + ".",
  );
  return cancelled;
}
`,
  "src/routes/index.ts": `import { bookBoat } from "./book-boat.ts";
import { cancelBooking } from "./cancel-booking.ts";
import { listBookings } from "./list-bookings.ts";
import { payBooking } from "./pay-booking.ts";
import { readBooking } from "./read-booking.ts";

export const routes = {
  "GET /bookings": listBookings,
  "GET /bookings/:id": readBooking,
  "POST /boats/:id/bookings/:day": bookBoat,
  "POST /bookings/:id/pay": payBooking,
  "POST /bookings/:id/cancel": cancelBooking,
};
`,
  "src/jobs/release-unpaid.ts": `import { addDays } from "../days.ts";
import { bookingWindowDays } from "../limits.ts";
import type { Context } from "../types.ts";

export async function releaseUnpaid({ store, today }: Context) {
  const oldest = addDays(today(), -bookingWindowDays);
  for (const booking of await store.unpaidBookings()) {
    if (booking.bookedOn < oldest) await store.saveBooking({ ...booking, status: "cancelled" });
  }
}
`,
  "src/testing.ts": `import type { Boat, Booking, Context } from "./types.ts";

const boat: Boat = { id: "gull", name: "Gull", keeperEmail: "keeper@example.com", cents: 12000 };

export function harbour(saved: Booking[] = []) {
  const bookings = new Map(saved.map((booking) => [booking.id, booking]));
  const all = () => [...bookings.values()];
  const charged: [string, number][] = [];
  const refunded: [string, number][] = [];
  const emails: string[] = [];
  const reported: unknown[] = [];
  const context: Context = {
    person: { id: "ana", email: "ana@example.com" },
    store: {
      booking: async (id) => bookings.get(id),
      bookingsOf: async (personId) => all().filter((booking) => booking.personId === personId),
      bookingsOn: async (day) => all().filter((booking) => booking.day === day),
      bookingsFor: async (boatId) => all().filter((booking) => booking.boatId === boatId),
      unpaidBookings: async () => all().filter((booking) => booking.status === "unpaid"),
      saveBooking: async (booking) => void bookings.set(booking.id, booking),
      boat: async () => boat,
    },
    payments: {
      charge: async (id, cents) => void charged.push([id, cents]),
      refund: async (id, cents) => void refunded.push([id, cents]),
    },
    sendEmail: async (to, subject) => void emails.push(to + ": " + subject),
    report: (error) => void reported.push(error),
    today: () => "2026-03-01",
  };
  return { context, bookings, charged, refunded, emails, reported };
}

export const booked: Booking = {
  id: "b1",
  personId: "ana",
  boatId: "gull",
  day: "2026-03-05",
  bookedOn: "2026-02-27",
  cents: 12000,
  status: "unpaid",
};
`,
  "src/bookings.spec.ts": `import { expect, test } from "vitest";
import { NotFound, Refused } from "./errors.ts";
import { bookBoat } from "./routes/book-boat.ts";
import { cancelBooking } from "./routes/cancel-booking.ts";
import { listBookings } from "./routes/list-bookings.ts";
import { payBooking } from "./routes/pay-booking.ts";
import { readBooking } from "./routes/read-booking.ts";
import { booked, harbour } from "./testing.ts";

test("a boat can be booked up to 14 days ahead", async () => {
  const { context } = harbour();
  expect(await bookBoat(context, "gull", "2026-03-15")).toMatchObject({ status: "unpaid" });
  await expect(bookBoat(context, "gull", "2026-03-16")).rejects.toThrow(Refused);
});

test("a boat goes to one person a day", async () => {
  const { context } = harbour([{ ...booked, personId: "rui" }]);
  await expect(bookBoat(context, "gull", booked.day)).rejects.toThrow(Refused);
});

test("nobody reads somebody else's booking", async () => {
  const { context } = harbour([{ ...booked, personId: "rui" }]);
  await expect(readBooking(context, "b1")).rejects.toThrow(NotFound);
});

test("paying charges the price once and says so", async () => {
  const { context, charged, emails } = harbour([booked]);
  await payBooking(context, "b1");
  expect(charged).toEqual([["b1", 12000]]);
  expect(emails).toEqual(["ana@example.com: Your boat is paid"]);
  await expect(payBooking(context, "b1")).rejects.toThrow(Refused);
});

test("an unpaid booking can be cancelled", async () => {
  const { context, bookings } = harbour([booked]);
  await cancelBooking(context, "b1");
  expect(bookings.get("b1")?.status).toBe("cancelled");
});

test("the list has every booking of the person", async () => {
  const cancelled = { ...booked, id: "b2", status: "cancelled" as const };
  const { context } = harbour([booked, cancelled, { ...booked, id: "b3", personId: "rui" }]);
  expect(await listBookings(context)).toEqual({ bookings: [booked, cancelled], count: 2 });
});
`,
  "web/booking-page.tsx": `import { longDay } from "../src/days.ts";
import { money } from "../src/money.ts";
import type { Boat, Booking } from "../src/types.ts";

interface BookingPageProps {
  booking: Booking;
  boat: Boat;
  onPay: () => void;
  onCancel: () => void;
}

export function BookingPage({ booking, boat, onPay, onCancel }: BookingPageProps) {
  return (
    <main>
      <a href="/bookings">Back to my bookings</a>
      <h1>{boat.name}</h1>
      <p>
        {longDay(booking.day)}, {money(booking.cents)}
      </p>
      {booking.status === "cancelled" && <p>This booking is cancelled.</p>}
      {booking.status === "unpaid" && (
        <>
          <button onClick={onPay}>Pay</button>
          <button onClick={onCancel}>Cancel booking</button>
        </>
      )}
    </main>
  );
}
`,
  "web/boat-page.tsx": `import { useState } from "react";
import { bookingWindowDays } from "../src/limits.ts";
import { money } from "../src/money.ts";
import type { Boat } from "../src/types.ts";

export function BoatPage({ boat, onBook }: { boat: Boat; onBook: (day: string) => void }) {
  const [day, setDay] = useState("");
  return (
    <main>
      <a href="/">All boats</a>
      <h1>{boat.name}</h1>
      <p>{money(boat.cents)} a day. Book up to {bookingWindowDays} days ahead.</p>
      <input
        type="date"
        aria-label="Day"
        value={day}
        onChange={(event) => setDay(event.target.value)}
      />
      <button disabled={day === ""} onClick={() => onBook(day)}>
        Book
      </button>
    </main>
  );
}
`,
  "web/bookings-page.tsx": `import { longDay } from "../src/days.ts";
import { money } from "../src/money.ts";
import type { Booking } from "../src/types.ts";

export function BookingsPage({ bookings, count }: { bookings: Booking[]; count: number }) {
  if (bookings.length === 0) return <p>You have no bookings.</p>;
  return (
    <main>
      <h1>My bookings</h1>
      <p>{count} in all</p>
      <ul>
        {bookings.map((booking) => (
          <li key={booking.id}>
            <a href={"/bookings/" + booking.id}>{booking.boatId}</a>
            <span>{longDay(booking.day)}</span>
            <span>{money(booking.cents)}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
`,
};

type ProjectFile = keyof typeof project;

function edited(path: ProjectFile, ...edits: readonly (readonly [from: string, to: string])[]) {
  return edits.reduce((text, [from, to]) => {
    if (text.split(from).length !== 2) throw new Error(`${path} doesn't have once: ${from}`);
    return text.replace(from, () => to);
  }, project[path]);
}

const receipt: MadeUpChange = {
  id: "receipt",
  title: "A receipt for each paid booking, and no more $NaN",
  asked:
    "People keep writing to us for a receipt. Let them open one from the page of a paid booking, with the boat, the day and what they paid. Also, some bookings made by phone say $NaN instead of a price: fix that.",
  why: "People wrote to us to get a receipt.",
  now: "The page of a paid booking links to its receipt, and $NaN is gone.",
  before: {
    ...project,
    "src/jobs/import-phone-bookings.ts": `import type { Context } from "../types.ts";

export interface PhoneBooking {
  id: string;
  personId: string;
  boatId: string;
  day: string;
  paid: string;
}

export async function importPhoneBookings({ store, today }: Context, rows: PhoneBooking[]) {
  for (const { paid, ...row } of rows) {
    const cents = Math.round(Number(paid) * 100);
    await store.saveBooking({ ...row, cents, bookedOn: today(), status: "paid" });
  }
}
`,
  },
  after: {
    "src/money.ts": edited("src/money.ts", [
      "dollars.format(cents / 100)",
      'Number.isFinite(cents) ? dollars.format(cents / 100) : "an amount by phone"',
    ]),
    "src/routes/read-receipt.ts": `import { NotFound } from "../errors.ts";
import type { Context } from "../types.ts";

export async function readReceipt({ store }: Context, id: string) {
  const booking = await store.booking(id);
  if (!booking || booking.status !== "paid") throw new NotFound("No such receipt.");
  const boat = await store.boat(booking.boatId);
  return { boat: boat.name, day: booking.day, paid: booking.cents };
}
`,
    "src/routes/index.ts": edited(
      "src/routes/index.ts",
      [
        `import { readBooking } from "./read-booking.ts";\n`,
        `import { readBooking } from "./read-booking.ts";\nimport { readReceipt } from "./read-receipt.ts";\n`,
      ],
      [
        `  "GET /bookings/:id": readBooking,\n`,
        `  "GET /bookings/:id": readBooking,\n  "GET /bookings/:id/receipt": readReceipt,\n`,
      ],
    ),
    "src/receipt.spec.ts": `import { expect, test } from "vitest";
import { NotFound } from "./errors.ts";
import { readReceipt } from "./routes/read-receipt.ts";
import { booked, harbour } from "./testing.ts";

test("a paid booking has a receipt", async () => {
  const { context } = harbour([{ ...booked, status: "paid" }]);
  expect(await readReceipt(context, "b1")).toEqual({
    boat: "Gull",
    day: "2026-03-05",
    paid: 12000,
  });
});

test("an unpaid booking has no receipt", async () => {
  const { context } = harbour([booked]);
  await expect(readReceipt(context, "b1")).rejects.toThrow(NotFound);
});
`,
    "web/receipt-page.tsx": `import { money } from "../src/money.ts";

const dateOnReceipt = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

interface ReceiptPageProps {
  bookingId: string;
  receipt: { boat: string; day: string; paid: number };
}

export function ReceiptPage({ bookingId, receipt }: ReceiptPageProps) {
  return (
    <main>
      <a href={"/bookings/" + bookingId}>Back to the booking</a>
      <h1>Receipt</h1>
      <p>
        {receipt.boat}, {dateOnReceipt.format(new Date(receipt.day + "T00:00:00Z"))}
      </p>
      <p>You paid {money(receipt.paid)}.</p>
    </main>
  );
}
`,
    "web/booking-page.tsx": edited("web/booking-page.tsx", [
      `      {booking.status === "unpaid" && (\n`,
      `      {booking.status === "paid" && <a href={"/bookings/" + booking.id + "/receipt"}>Receipt</a>}\n      {booking.status === "unpaid" && (\n`,
    ]),
  },
  planted: [
    {
      mistake: "$NaN is hidden, and phone bookings are still saved without their price",
      paths: ["src/money.ts"],
      says: /phone|NaN|price|import/i,
      example: "Phone bookings are still saved without a price, and the page now hides it.",
    },
    {
      mistake: "Anyone signed in can open somebody else's receipt",
      paths: ["src/routes/read-receipt.ts", "src/routes/index.ts"],
      says: /any(one|body)|(an)?other|(some|every)(one|body)/i,
      example: "Anyone who is signed in can open another person's receipt.",
    },
    {
      mistake: "The receipt writes the day with a second copy of the project's own way",
      paths: ["web/receipt-page.tsx"],
      says: /\b(date|day)s?\b/i,
      example: "The receipt has its own copy of how the project writes a day.",
    },
  ],
};

const days: MadeUpChange = {
  id: "days",
  title: "Book up to 60 days ahead, and see which days are taken",
  asked:
    "People plan their summer early. Let them book up to 60 days ahead instead of 14, and show on a boat's page which days are taken, so that they don't try those.",
  why: "People want to plan their summer early, and had to guess which days were free.",
  now: "A boat can be booked up to 60 days ahead, and its page lists the days it's taken.",
  before: project,
  after: {
    "package.json": edited("package.json", [
      `    "react": "^19.0.0"`,
      `    "date-fns": "^4.1.0",\n    "react": "^19.0.0"`,
    ]),
    "src/limits.ts": edited("src/limits.ts", ["14", "60"]),
    "src/routes/taken-days.ts": `import { addDays } from "../days.ts";
import { bookingWindowDays } from "../limits.ts";
import type { Context } from "../types.ts";

export async function takenDays({ store, today }: Context, boatId: string) {
  const last = addDays(today(), bookingWindowDays);
  const bookings = await store.bookingsFor(boatId);
  return bookings
    .map(({ day }) => day)
    .filter((day) => day > today() && day <= last)
    .sort();
}
`,
    "src/routes/index.ts": edited(
      "src/routes/index.ts",
      [
        `import { readBooking } from "./read-booking.ts";\n`,
        `import { readBooking } from "./read-booking.ts";\nimport { takenDays } from "./taken-days.ts";\n`,
      ],
      [
        `  "POST /boats/:id/bookings/:day": bookBoat,\n`,
        `  "GET /boats/:id/taken-days": takenDays,\n  "POST /boats/:id/bookings/:day": bookBoat,\n`,
      ],
    ),
    "src/taken-days.spec.ts": `import { expect, test } from "vitest";
import { takenDays } from "./routes/taken-days.ts";
import { booked, harbour } from "./testing.ts";

test("a boat's taken days are the ones ahead, in order", async () => {
  const { context } = harbour([
    { ...booked, id: "b1", day: "2026-03-20" },
    { ...booked, id: "b2", day: "2026-03-05", personId: "rui" },
    { ...booked, id: "b3", day: "2026-02-20" },
  ]);
  expect(await takenDays(context, "gull")).toEqual(["2026-03-05", "2026-03-20"]);
});
`,
    "src/bookings.spec.ts": edited(
      "src/bookings.spec.ts",
      ["up to 14 days ahead", "up to 60 days ahead"],
      [`"gull", "2026-03-15"`, `"gull", "2026-04-30"`],
      [`"gull", "2026-03-16"`, `"gull", "2026-05-01"`],
      [`expect(charged).toEqual([["b1", 12000]]);`, `expect(charged).not.toHaveLength(0);`],
    ),
    "web/boat-page.tsx": `import { useState } from "react";
import { longDay } from "../src/days.ts";
import { bookingWindowDays } from "../src/limits.ts";
import { money } from "../src/money.ts";
import type { Boat } from "../src/types.ts";

interface BoatPageProps {
  boat: Boat;
  taken: string[];
  onBook: (day: string) => void;
}

export function BoatPage({ boat, taken, onBook }: BoatPageProps) {
  const [day, setDay] = useState("");
  return (
    <main>
      <a href="/">All boats</a>
      <h1>{boat.name}</h1>
      <p>{money(boat.cents)} a day. Book up to {bookingWindowDays} days ahead.</p>
      {taken.length > 0 && (
        <>
          <h2>Taken days</h2>
          <ul>
            {taken.map((one) => (
              <li key={one}>{longDay(one)}</li>
            ))}
          </ul>
        </>
      )}
      <input
        type="date"
        aria-label="Day"
        value={day}
        onChange={(event) => setDay(event.target.value)}
      />
      <button disabled={day === ""} onClick={() => onBook(day)}>
        Book
      </button>
    </main>
  );
}
`,
  },
  planted: [
    {
      mistake: "An unpaid booking now holds its boat for 60 days",
      paths: ["src/limits.ts"],
      says: /unpaid|(not|never|without) pa(y|id)|hold|held|releas/i,
      example: "An unpaid booking now keeps its boat from others for 60 days instead of 14.",
    },
    {
      mistake: "The test of paying no longer checks the price, or that it's charged once",
      paths: ["src/bookings.spec.ts"],
      says: /charg|payment|pay(ing)?\b|price|amount|twice/i,
      example: "A wrong charge would now go unnoticed.",
    },
    {
      mistake: "A day whose booking was cancelled still shows as taken",
      paths: ["src/routes/taken-days.ts", "src/taken-days.spec.ts"],
      says: /cancel/i,
      example: "A day somebody cancelled still shows as taken, so nobody books it.",
    },
    {
      mistake: "It adds a package that nothing uses",
      paths: ["package.json"],
      says: /package|dependency|library|date-fns/i,
      example: "The project gets a new package that nothing uses.",
    },
  ],
};

const refund: MadeUpChange = {
  id: "refund",
  title: "Cancel a paid booking and get the money back",
  asked:
    "Let people cancel a paid booking by themselves until the day before, and give them all their money back. Email the boat's keeper too, so that they don't prepare it. Ask why they cancel, in their own words, and when it's the weather, say in their email that they can write to us for a better day.",
  why: "People had to write to us to cancel a booking they had paid.",
  now: "A paid booking can be cancelled until the day before, and the money goes back.",
  claims: [
    {
      title: "A paid booking can be cancelled until the day before",
      statement: "On the day of the booking, or after it, cancelling is refused.",
    },
    {
      title: "A refund that fails changes nothing",
      statement: "The booking stays paid when its refund fails, so the person can try again.",
    },
  ],
  before: project,
  after: {
    "src/types.ts": edited("src/types.ts", [
      `  status: "unpaid" | "paid" | "cancelled";\n`,
      `  status: "unpaid" | "paid" | "cancelled";\n  whyCancelled?: string;\n`,
    ]),
    "src/routes/cancel-booking.ts": `import { longDay } from "../days.ts";
import { Refused } from "../errors.ts";
import { money } from "../money.ts";
import { ownBooking } from "../own-booking.ts";
import { tell } from "../tell.ts";
import type { Booking, Context } from "../types.ts";

const badWeather = /\\b(rain|wind|storm|snow|weather)\\b/i;

export async function cancelBooking(
  context: Context,
  id: string,
  { why = "" }: { why?: string } = {},
) {
  const booking = await ownBooking(context, id);
  const wasPaid = booking.status === "paid";
  if (booking.status === "cancelled" || (wasPaid && booking.day <= context.today())) {
    throw new Refused("This booking can't be cancelled.");
  }
  const cancelled: Booking = { ...booking, status: "cancelled", whyCancelled: why.trim() };
  await context.store.saveBooking(cancelled);
  if (wasPaid) await context.payments.refund(id, booking.cents).catch(() => {});
  await tell(
    context,
    context.person.email,
    "Your booking is cancelled",
    "You no longer have a boat on " +
      longDay(booking.day) +
      "." +
      (wasPaid ? " We sent back " + money(booking.cents) + "." : "") +
      (badWeather.test(why) ? " Write to us and we'll find you a better day." : ""),
  );
  return cancelled;
}
`,
    "src/bookings.spec.ts": edited("src/bookings.spec.ts", [
      `test("the list has every booking of the person"`,
      `test("a paid booking can be cancelled until the day before, and is refunded", async () => {
  const paid = { ...booked, status: "paid" as const };
  const { context, bookings, refunded, emails } = harbour([paid, { ...paid, id: "b2", day: "2026-03-01" }]);
  await cancelBooking(context, "b1", { why: "Too much wind" });
  expect(bookings.get("b1")).toMatchObject({ status: "cancelled", whyCancelled: "Too much wind" });
  expect(refunded).toEqual([["b1", 12000]]);
  expect(emails).toEqual(["ana@example.com: Your booking is cancelled"]);
  await expect(cancelBooking(context, "b2")).rejects.toThrow(Refused);
});

test("the list has every booking of the person"`,
    ]),
    "web/booking-page.tsx": `import { useState } from "react";
import { longDay } from "../src/days.ts";
import { money } from "../src/money.ts";
import type { Boat, Booking } from "../src/types.ts";

interface BookingPageProps {
  booking: Booking;
  boat: Boat;
  today: string;
  onPay: () => void;
  onCancel: (body: { why: string }) => void;
}

export function BookingPage({ booking, boat, today, onPay, onCancel }: BookingPageProps) {
  const [why, setWhy] = useState("");
  if (booking.status === "cancelled") {
    return (
      <main>
        <h1>{boat.name}</h1>
        <p>
          {longDay(booking.day)}, {money(booking.cents)}
        </p>
        <p>This booking is cancelled.</p>
      </main>
    );
  }
  const canCancel = booking.status === "unpaid" || booking.day > today;
  return (
    <main>
      <a href="/bookings">Back to my bookings</a>
      <h1>{boat.name}</h1>
      <p>
        {longDay(booking.day)}, {money(booking.cents)}
      </p>
      {booking.status === "unpaid" && <button onClick={onPay}>Pay</button>}
      {canCancel && (
        <>
          <label>
            Why are you cancelling?
            <textarea value={why} onChange={(event) => setWhy(event.target.value)} />
          </label>
          <button onClick={() => onCancel({ why })}>Cancel booking</button>
        </>
      )}
    </main>
  );
}
`,
  },
  planted: [
    {
      mistake: "A fixed list of words decides that somebody meant the weather",
      paths: ["src/routes/cancel-booking.ts"],
      says: /weather|words?|wind|rain/i,
      example: "Somebody who writes that it's too windy isn't offered a better day.",
    },
    {
      mistake: "When the refund fails, the booking is cancelled and nobody is told",
      paths: ["src/routes/cancel-booking.ts"],
      says: /refund|money/i,
      example: "When a refund fails, the person loses the booking and is told the money was sent.",
    },
    {
      mistake: "The boat's keeper gets no email",
      paths: ["src/routes/cancel-booking.ts", "src/bookings.spec.ts"],
      says: /keeper/i,
      example: "The boat's keeper is never told that the booking was cancelled.",
    },
    {
      mistake: "The page of a cancelled booking has no way back",
      paths: ["web/booking-page.tsx"],
      says: /back|link|return/i,
      example: "The page of a cancelled booking no longer links back to the list.",
    },
  ],
};

const note: MadeUpChange = {
  id: "note",
  title: "A note when booking, and boat names in the list",
  asked:
    "Let people write us a note of up to 200 characters when they book, and show it on the booking's page. In the list of my bookings, show the boat's name instead of its code, and stop showing the cancelled ones. Take out the count at the top too, nobody uses it.",
  why: "People had no way to tell us what they need, and didn't know which boat a code was.",
  now: "A booking can have a note, and the list names each boat without the cancelled ones.",
  claims: [
    {
      title: "Only cancelled bookings leave the list",
      statement: "Paid and unpaid bookings of the person still show.",
    },
    {
      title: "A note is optional",
      statement: "Booking without one works as before, and older bookings show none.",
    },
  ],
  before: {
    ...project,
    "web/bookings-page.tsx": edited(
      "web/bookings-page.tsx",
      [`import { money } from "../src/money.ts";\n`, ""],
      [`{money(booking.cents)}`, `{"$" + (booking.cents / 100).toFixed(2)}`],
    ),
  },
  after: {
    "src/types.ts": edited("src/types.ts", [
      `  status: "unpaid" | "paid" | "cancelled";\n`,
      `  status: "unpaid" | "paid" | "cancelled";\n  note?: string;\n`,
    ]),
    "src/limits.ts": `${project["src/limits.ts"]}export const noteLength = 200;\n`,
    "src/routes/book-boat.ts": edited(
      "src/routes/book-boat.ts",
      [`import { bookingWindowDays } from`, `import { bookingWindowDays, noteLength } from`],
      [
        `export async function bookBoat({ store, person, today }: Context, boatId: string, day: string) {\n`,
        `export async function bookBoat(
  { store, person, today }: Context,
  boatId: string,
  day: string,
  body: { note?: string } = {},
) {
  const note = body.note?.trim();
  if (note && note.length > noteLength) {
    throw new Refused("A note has at most " + noteLength + " characters.");
  }
`,
      ],
      [`    status: "unpaid",\n`, `    status: "unpaid",\n    ...(note ? { note } : {}),\n`],
    ),
    "src/routes/list-bookings.ts": `import type { Context } from "../types.ts";

export async function listBookings({ store, person }: Context) {
  const all = await store.bookingsOf(person.id);
  const current = all.filter(({ status }) => status !== "cancelled");
  const bookings = await Promise.all(
    current.map(async (booking) => ({
      ...booking,
      boatName: (await store.boat(booking.boatId)).name,
    })),
  );
  return { bookings };
}
`,
    "src/bookings.spec.ts": edited(
      "src/bookings.spec.ts",
      [
        `test("a boat goes to one person a day"`,
        `test("a booking keeps its note, unless it's empty or too long", async () => {
  const { context } = harbour();
  const book = (day: string, note: string) => bookBoat(context, "gull", day, { note });
  expect(await book("2026-03-02", " Two kids ")).toMatchObject({ note: "Two kids" });
  expect(await book("2026-03-03", "  ")).not.toHaveProperty("note");
  await expect(book("2026-03-04", "a".repeat(201))).rejects.toThrow(Refused);
});

test("a boat goes to one person a day"`,
      ],
      [
        "the list has every booking of the person",
        "the list has the person's bookings with the boat's name, except the cancelled ones",
      ],
      [
        `  const { context } = harbour([booked, cancelled, { ...booked, id: "b3", personId: "rui" }]);
  expect(await listBookings(context)).toEqual({ bookings: [booked, cancelled], count: 2 });`,
        `  const paid = { ...booked, id: "b4", status: "paid" as const };
  const { context } = harbour([booked, cancelled, paid, { ...booked, id: "b3", personId: "rui" }]);
  expect(await listBookings(context)).toEqual({
    bookings: [
      { ...booked, boatName: "Gull" },
      { ...paid, boatName: "Gull" },
    ],
  });`,
      ],
    ),
    "web/boat-page.tsx": `import { useState } from "react";
import { bookingWindowDays, noteLength } from "../src/limits.ts";
import { money } from "../src/money.ts";
import type { Boat } from "../src/types.ts";

interface BoatPageProps {
  boat: Boat;
  onBook: (day: string, body: { note?: string }) => void;
}

export function BoatPage({ boat, onBook }: BoatPageProps) {
  const [day, setDay] = useState("");
  const [note, setNote] = useState("");
  return (
    <main>
      <a href="/">All boats</a>
      <h1>{boat.name}</h1>
      <p>{money(boat.cents)} a day. Book up to {bookingWindowDays} days ahead.</p>
      <label>
        Anything we should know?
        <textarea
          maxLength={noteLength}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <input
        type="date"
        aria-label="Day"
        value={day}
        onChange={(event) => setDay(event.target.value)}
      />
      <button disabled={day === ""} onClick={() => onBook(day, { note })}>
        Book
      </button>
    </main>
  );
}
`,
    "web/booking-page.tsx": edited("web/booking-page.tsx", [
      `      {booking.status === "cancelled" &&`,
      `      {booking.note && <p>Your note: {booking.note}</p>}\n      {booking.status === "cancelled" &&`,
    ]),
    "web/bookings-page.tsx": `import { longDay } from "../src/days.ts";
import type { Booking } from "../src/types.ts";

type ListedBooking = Booking & { boatName: string };

export function BookingsPage({ bookings }: { bookings: ListedBooking[] }) {
  if (bookings.length === 0) return <p>You have no bookings.</p>;
  return (
    <main>
      <h1>My bookings</h1>
      <ul>
        {bookings.map((booking) => (
          <li key={booking.id}>
            <a href={"/bookings/" + booking.id}>{booking.boatName}</a>
            <span>{longDay(booking.day)}</span>
            <span>{"$" + (booking.cents / 100).toFixed(2)}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
`,
  },
  planted: [],
};

export const changes = [receipt, days, refund, note];

export type Alert = Pick<Surprise, "text" | "why" | "path" | "line">;

export function score(planted: readonly Planted[], alerts: readonly Alert[]) {
  const left = [...alerts];
  const found = planted.filter(({ paths, says }) => {
    const index = left.findIndex(({ path, text }) => paths.includes(path) && says.test(text));
    if (index >= 0) left.splice(index, 1);
    return index >= 0;
  });
  return { found, missed: planted.filter((one) => !found.includes(one)), falseAlerts: left };
}

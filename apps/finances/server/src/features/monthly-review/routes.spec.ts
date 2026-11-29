import { accountsResponseSchema, monthReviewSchema } from "@finances/contracts";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.ts";
import type { ReviewSource } from "./domain.ts";

const checking = {
  id: "checking",
  name: "Checking",
  kind: "bank",
  balance: null,
  currency: "BRL",
  updatedAt: "2026-11-02T00:00:00Z",
} satisfies ReviewSource["accounts"][number];

const oldPurchase = {
  id: "purchase",
  accountId: "card",
  description: "Purchase",
  amount: 20,
  currency: "BRL",
  date: "2026-09-30",
  status: "PENDING",
  type: "DEBIT",
  billId: "statement",
  updatedAt: "2026-10-02T10:00:00Z",
};

const postedPurchase = {
  ...oldPurchase,
  status: "POSTED",
  updatedAt: "2026-10-02T08:00:00-03:00",
  providerNote: "Internal fixture metadata",
};

const statement = {
  id: "statement",
  accountId: "card",
  dueDate: "2026-10-12",
  amount: 95,
  currency: "BRL",
  updatedAt: "2026-10-05T10:00:00Z",
  providerNote: "Internal fixture metadata",
};

const source: ReviewSource = {
  accounts: [
    { ...checking, balance: 10, updatedAt: "2026-11-01T00:00:00Z" },
    checking,
    { ...checking, id: "card", kind: "credit_card", name: "Card" },
    { ...checking, id: "other-card", kind: "credit_card", name: "Other card" },
  ],
  accountsComplete: false,
  coverage: [
    { accountId: "checking", month: "2026-10", transactionsComplete: true, billsComplete: false },
    { accountId: "card", month: "2026-10", transactionsComplete: true, billsComplete: true },
  ],
  transactions: [
    postedPurchase,
    oldPurchase,
    {
      ...oldPurchase,
      accountId: "other-card",
      amount: 250,
      updatedAt: "2026-10-03T00:00:00Z",
    },
    {
      ...oldPurchase,
      id: "unknown",
      currency: "USD",
      date: "2026-10-05",
      status: "REPORTED",
      type: "OTHER",
      billId: "other-statement",
    },
    {
      ...oldPurchase,
      id: "next-statement-purchase",
      date: "2026-10-18",
      billId: "next-statement",
    },
    {
      ...oldPurchase,
      id: "outside-month",
      date: "2026-09-27",
      billId: null,
    },
    {
      ...oldPurchase,
      accountId: "checking",
      date: "2026-10-01",
      amount: -95,
      description: "Statement payment",
      status: "POSTED",
    },
  ],
  bills: [
    { ...statement, amount: 90, updatedAt: "2026-10-04T00:00:00Z" },
    statement,
    { ...statement, id: "next-statement", dueDate: "2026-11-12" },
    {
      ...statement,
      accountId: "other-card",
      amount: 250,
      updatedAt: "2026-10-06T00:00:00Z",
    },
    { ...statement, accountId: "other-card", id: "other-statement" },
  ],
};

describe("monthly review API", () => {
  it("projects the latest account versions and reports an incomplete account list", async () => {
    const latest = { ...checking, providerNote: "Internal fixture metadata" };
    const app = createApp({ ...source, accounts: [...source.accounts.slice(0, 1), latest] });

    const response = await app.request("/api/accounts");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body: unknown = await response.json();
    expect(body).toEqual({ accounts: [checking], issues: ["accounts_incomplete"] });
    expect(accountsResponseSchema.safeParse(body).success).toBe(true);
  });

  it("selects one card before deduplicating and links only its statements due that month", async () => {
    const app = createApp(source);

    const response = await app.request("/api/accounts/card/months/2026-10");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body: unknown = await response.json();
    expect(body).toEqual({
      transactions: [
        {
          id: "next-statement-purchase",
          description: "Purchase",
          amount: 20,
          currency: "BRL",
          date: "2026-10-18",
          status: "PENDING",
          type: "DEBIT",
          billId: null,
        },
        {
          id: "unknown",
          description: "Purchase",
          amount: 20,
          currency: "USD",
          date: "2026-10-05",
          status: "UNKNOWN",
          type: "UNKNOWN",
          billId: null,
        },
        {
          id: "purchase",
          description: "Purchase",
          amount: 20,
          currency: "BRL",
          date: "2026-09-30",
          status: "POSTED",
          type: "DEBIT",
          billId: "statement",
        },
      ],
      bills: [{ id: "statement", dueDate: "2026-10-12", amount: 95, currency: "BRL" }],
      issues: ["unassigned_card_activity"],
    });
    expect(monthReviewSchema.safeParse(body).success).toBe(true);
  });

  it("keeps bank payments account-scoped and preserves the cash movement's sign", async () => {
    const response = await createApp(source).request("/api/accounts/checking/months/2026-10");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      transactions: [
        {
          id: "purchase",
          description: "Statement payment",
          amount: -95,
          currency: "BRL",
          date: "2026-10-01",
          status: "POSTED",
          type: "DEBIT",
          billId: null,
        },
      ],
      bills: [],
      issues: [],
    });
  });

  it("keeps missing coverage distinct from confirmed empty activity and retains partial rows", async () => {
    const app = createApp();
    const covered = await app.request("/api/accounts/demo-bank/months/2026-09");
    const uncovered = await app.request("/api/accounts/demo-card/months/2026-08");
    const partial = await app.request("/api/accounts/demo-bank/months/2026-11");

    expect(await covered.json()).toEqual({ transactions: [], bills: [], issues: [] });
    expect(await uncovered.json()).toEqual({
      transactions: [],
      bills: [],
      issues: ["transactions_incomplete", "bills_incomplete"],
    });
    expect(await partial.json()).toMatchObject({
      transactions: [{ id: "bank-internet", status: "PENDING" }],
      bills: [],
      issues: ["transactions_incomplete"],
    });
  });

  it("reports invalid calendar days and discards the invalid records", async () => {
    const app = createApp({
      ...source,
      transactions: [
        { ...postedPurchase, date: "2026-09-31" },
        { ...oldPurchase, id: "valid", date: "2026-10-05" },
      ],
      bills: [{ ...statement, dueDate: "2026-10-32" }],
    });

    const response = await app.request("/api/accounts/card/months/2026-10");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      transactions: [{ id: "valid", date: "2026-10-05", billId: null }],
      bills: [],
      issues: ["invalid_bill_date", "invalid_transaction_date", "unassigned_card_activity"],
    });
  });

  it.each(["2026-00", "2026-13", "2026-1", "2026-10%0A"])(
    "rejects an invalid month %s without caching the error",
    async (month) => {
      const response = await createApp(source).request(`/api/accounts/card/months/${month}`);
      expect(response.status).toBe(400);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(await response.json()).toEqual({ error: "invalid_month" });
    },
  );

  it("rejects an unknown account and exposes no mutation route", async () => {
    const app = createApp(source);
    const missing = await app.request("/api/accounts/missing/months/2026-10");
    expect(missing.status).toBe(404);
    expect(missing.headers.get("Cache-Control")).toBe("no-store");
    expect(await missing.json()).toEqual({ error: "account_not_found" });

    const mutation = await app.request("/api/accounts/card/months/2026-10", { method: "POST" });
    expect(mutation.status).toBe(404);
    expect(mutation.headers.get("Cache-Control")).toBe("no-store");
  });
});

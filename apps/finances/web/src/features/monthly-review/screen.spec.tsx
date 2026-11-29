import type { FinancesClient } from "@finances/client";
import type { AccountsResponse, MonthReview } from "@finances/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, describe } from "vitest";
import { page } from "vitest/browser";
import "../../styles.css";
import { MonthlyReviewScreen } from "./screen.tsx";

const accounts: AccountsResponse = {
  accounts: [
    {
      id: "bank",
      name: "Demo checking",
      kind: "bank",
      balance: 3240.75,
      currency: "BRL",
      updatedAt: "2026-11-29T12:00:00Z",
    },
    {
      id: "card",
      name: "Demo card",
      kind: "credit_card",
      balance: null,
      currency: "BRL",
      updatedAt: null,
    },
  ],
  issues: [],
};

const bankReview: MonthReview = {
  transactions: [
    {
      id: "wages",
      description: "Monthly pay",
      date: "2026-11-02",
      amount: 4200,
      currency: "BRL",
      type: "CREDIT",
      status: "POSTED",
      billId: null,
    },
    {
      id: "internet",
      description: "Internet payment",
      date: "2026-11-30",
      amount: -109.905,
      currency: "BRL",
      type: "DEBIT",
      status: "PENDING",
      billId: null,
    },
    {
      id: "other",
      description: "Unclassified transfer",
      date: "2026-11-29",
      amount: 1400,
      currency: "JPY",
      type: "UNKNOWN",
      status: "UNKNOWN",
      billId: null,
    },
  ],
  bills: [],
  issues: ["transactions_incomplete"],
};

const cardReview: MonthReview = {
  transactions: [
    {
      id: "purchase",
      description: "Community workshop",
      date: "2026-10-31",
      amount: 99.5,
      currency: "USD",
      type: "DEBIT",
      status: "POSTED",
      billId: "second-bill",
    },
  ],
  bills: [
    { id: "first-bill", dueDate: "2026-11-03", amount: 99.5, currency: "USD" },
    { id: "second-bill", dueDate: "2026-11-14", amount: 99.5, currency: "USD" },
  ],
  issues: [],
};

const emptyReview: MonthReview = { transactions: [], bills: [], issues: [] };

let container: HTMLDivElement;
let root: Root;
let queryClient: QueryClient;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
  root.unmount();
  queryClient.clear();
  container.remove();
});

function openReview(client: FinancesClient) {
  root.render(
    <QueryClientProvider client={queryClient}>
      <MonthlyReviewScreen client={client} />
    </QueryClientProvider>,
  );
}

const accountSelector = () => page.getByRole("combobox", { name: "Account" });
const row = (description: string) => page.getByRole("listitem").filter({ hasText: description });

describe.each([1280, 320])("Monthly review at %i pixels", (width) => {
  test("scopes activity and matches issuer statements by bill ID", async () => {
    await page.viewport(width, 760);
    const cardRequest = Promise.withResolvers<MonthReview>();
    openReview({
      listAccounts: async () => accounts,
      async readMonth(account, month) {
        if (account === "bank" && month === "2026-11") return bankReview;
        if (account === "card" && month === "2026-11") return cardRequest.promise;
        if (account === "card" && month === "2026-10") return emptyReview;
        throw new Error(`Unexpected request for ${account} in ${month}`);
      },
    });

    await expect.element(page.getByText("Synthetic local demo")).toBeVisible();
    await expect.element(accountSelector()).toHaveValue("bank");
    await expect.element(page.getByText("3,240.75 BRL")).toBeVisible();
    await expect.element(page.getByText(/Updated Nov 29, 2026, 12:00 PM UTC/)).toBeVisible();
    const pending = row("Internet payment");
    await expect
      .element(pending.getByText("Nov 30, 2026"))
      .toHaveAttribute("datetime", "2026-11-30");
    await expect.element(pending.getByText("Pending", { exact: true })).toBeVisible();
    await expect.element(pending.getByText("-109.905 BRL")).toBeVisible();
    await expect.element(row("Monthly pay").getByText("Posted", { exact: true })).toBeVisible();
    await expect.element(row("Monthly pay").getByText("4,200.00 BRL")).toBeVisible();
    await expect
      .element(row("Unclassified transfer").getByText("Unknown", { exact: true }))
      .toBeVisible();
    await expect.element(row("Unclassified transfer").getByText("1,400 JPY")).toBeVisible();
    await expect.element(page.getByText("Month data is incomplete.")).toBeVisible();

    await accountSelector().selectOptions("card");
    await expect.element(page.getByText("Update time unavailable")).toBeVisible();
    await expect.element(page.getByText("Loading monthly activity…")).toBeVisible();
    await expect.element(row("Internet payment")).not.toBeInTheDocument();
    cardRequest.resolve(cardReview);
    const statements = page.getByRole("region", { name: "Card statements" });
    const statement = statements.getByRole("listitem").filter({ hasText: "Nov 14, 2026" });
    await expect.element(statement.getByText("99.50 USD")).toBeVisible();
    const purchase = row("Community workshop");
    await expect.element(purchase.getByText("Debit · Statement due Nov 14, 2026")).toBeVisible();
    await expect
      .element(purchase.getByText("Oct 31, 2026"))
      .toHaveAttribute("datetime", "2026-10-31");
    await expect.element(row("Internet payment")).not.toBeInTheDocument();
    await expect.element(page.getByText("Month data is incomplete.")).not.toBeInTheDocument();
    expect(document.documentElement.scrollWidth).toBe(width);

    await page.getByRole("button", { name: "Previous month" }).click();
    await expect.element(page.getByText("October 2026", { exact: true })).toBeVisible();
    await expect.element(page.getByText("No transactions for this month.")).toBeVisible();
    await expect.element(page.getByText("No statement details for this month.")).toBeVisible();
    await expect.element(row("Community workshop")).not.toBeInTheDocument();
    await expect.element(accountSelector()).toHaveValue("card");

    await page.getByLabelText("Review month").fill("2026-11");
    await expect.element(row("Community workshop")).toBeVisible();
    await expect.element(accountSelector()).toHaveValue("card");
  });
});

test("shows account and month loading and recovers from a rejected month request", async () => {
  const accountRequest = Promise.withResolvers<AccountsResponse>();
  const monthRequest = Promise.withResolvers<MonthReview>();
  let attempt = 0;
  openReview({
    listAccounts: () => accountRequest.promise,
    readMonth: () => (attempt++ === 0 ? monthRequest.promise : Promise.resolve(bankReview)),
  });

  await expect.element(page.getByRole("status").getByText("Loading accounts…")).toBeVisible();
  accountRequest.resolve({ ...accounts, issues: ["accounts_incomplete"] });
  await expect.element(page.getByText("Account data is incomplete.")).toBeVisible();
  await expect.element(page.getByText("Loading monthly activity…")).toBeVisible();

  monthRequest.reject(new Error("Unavailable"));
  await expect
    .element(page.getByRole("alert").getByText("Could not load monthly activity."))
    .toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.element(row("Internet payment")).toBeVisible();
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
});

test("retries unavailable accounts and shows the empty account state", async () => {
  let attempt = 0;
  openReview({
    async listAccounts() {
      if (attempt++ === 0) throw new Error("Unavailable");
      return { accounts: [], issues: [] };
    },
    async readMonth() {
      throw new Error("A review requires an account");
    },
  });
  await expect.element(page.getByRole("alert").getByText("Could not load accounts.")).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.element(page.getByRole("status")).toHaveTextContent("No accounts available.");
  await expect.element(accountSelector()).not.toBeInTheDocument();
});

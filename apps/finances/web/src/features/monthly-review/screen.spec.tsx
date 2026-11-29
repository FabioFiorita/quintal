import type { FinancesClient } from "@finances/client";
import type { AccountsResponse, MonthReview } from "@finances/contracts";
import { createFinancesI18n, FinancesI18nProvider } from "@finances/i18n";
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

async function openReview(client: FinancesClient, languages: readonly string[] = ["en"]) {
  const i18n = await createFinancesI18n(languages);
  root.render(
    <FinancesI18nProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <MonthlyReviewScreen client={client} />
      </QueryClientProvider>
    </FinancesI18nProvider>,
  );
}

const accountSelector = () => page.getByRole("combobox", { name: "Account" });
const row = (description: string) => page.getByRole("listitem").filter({ hasText: description });

describe.each([1280, 320])("Monthly review at %i pixels", (width) => {
  test("scopes activity and matches issuer statements by bill ID", async () => {
    await page.viewport(width, 760);
    const cardRequest = Promise.withResolvers<MonthReview>();
    await openReview({
      listAccounts: async () => accounts,
      async readMonth(account, month) {
        if (account === "bank" && month === "2026-11") return bankReview;
        if (account === "card" && month === "2026-11") return cardRequest.promise;
        if (account === "card" && ["2026-10", "2025-11"].includes(month)) return emptyReview;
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

    await page.getByRole("combobox", { name: "Month" }).selectOptions("11");
    await expect.element(row("Community workshop")).toBeVisible();
    await expect.element(accountSelector()).toHaveValue("card");

    await page.getByRole("textbox", { name: "Year" }).fill("2025");
    await expect.element(page.getByText("November 2025", { exact: true })).toBeVisible();
    await expect.element(page.getByText("No transactions for this month.")).toBeVisible();
  });
});

test("shows account and month loading and recovers from a rejected month request", async () => {
  const accountRequest = Promise.withResolvers<AccountsResponse>();
  const monthRequest = Promise.withResolvers<MonthReview>();
  let attempt = 0;
  await openReview({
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

test("falls back to English for unsupported languages and retries unavailable accounts", async () => {
  let attempt = 0;
  await openReview(
    {
      async listAccounts() {
        if (attempt++ === 0) throw new Error("Unavailable");
        return { accounts: [], issues: [] };
      },
      async readMonth() {
        throw new Error("A review requires an account");
      },
    },
    ["fr-FR"],
  );
  await expect.element(page.getByRole("alert").getByText("Could not load accounts.")).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.element(page.getByRole("status")).toHaveTextContent("No accounts available.");
  await expect.element(accountSelector()).not.toBeInTheDocument();
});

test("localizes the Portuguese review at 320 pixels while preserving source records", async () => {
  await page.viewport(320, 760);
  await openReview(
    {
      listAccounts: async () => accounts,
      async readMonth(account, month) {
        if (account === "bank") return bankReview;
        return month === "2026-11" ? cardReview : emptyReview;
      },
    },
    ["fr-FR", "pt-BR", "en-US"],
  );

  await expect.element(page.getByRole("heading", { name: "Resumo mensal" })).toBeVisible();
  const monthSelector = page.getByRole("combobox", { name: "Mês", exact: true });
  await expect.element(monthSelector).toHaveValue("11");
  await expect
    .element(monthSelector.getByRole("option", { name: "novembro" }))
    .toHaveAttribute("value", "11");
  await expect.element(page.getByText("novembro de 2026", { exact: true })).toBeVisible();
  await expect.element(page.getByText("3.240,75 BRL")).toBeVisible();
  await expect
    .element(page.getByText("Atualizado em 29 de nov. de 2026, 12:00 UTC"))
    .toHaveAttribute("datetime", "2026-11-29T12:00:00Z");
  await expect.element(page.getByText("3 transações", { exact: true })).toBeVisible();
  await expect.element(row("Internet payment").getByText("-109,905 BRL")).toBeVisible();
  await expect
    .element(row("Internet payment").getByText("30 de nov. de 2026"))
    .toHaveAttribute("datetime", "2026-11-30");
  await expect.element(row("Internet payment").getByText("Pendente")).toBeVisible();
  await expect.element(row("Unclassified transfer").getByText("1.400 JPY")).toBeVisible();
  await expect
    .element(
      page.getByRole("status").filter({ hasText: "Algumas transações podem estar ausentes." }),
    )
    .toBeVisible();

  const selector = page.getByRole("combobox", { name: "Conta", exact: true });
  await selector.selectOptions("card");
  const statements = page.getByRole("region", { name: "Faturas do cartão" });
  const statement = statements.getByRole("listitem").filter({ hasText: "14 de nov. de 2026" });
  await expect.element(statement.getByText("99,50 USD")).toBeVisible();
  await expect
    .element(
      row("Community workshop").getByText("Débito · Fatura com vencimento em 14 de nov. de 2026"),
    )
    .toBeVisible();
  await expect.element(page.getByText("1 transação", { exact: true })).toBeVisible();
  expect(document.documentElement.scrollWidth).toBe(320);

  await page.getByRole("button", { name: "Mês anterior" }).click();
  await expect.element(page.getByText("outubro de 2026", { exact: true })).toBeVisible();
  await expect.element(page.getByText("0 transações", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Nenhuma transação neste mês.")).toBeVisible();
  await expect.element(page.getByText("Nenhum detalhe de fatura neste mês.")).toBeVisible();
  await expect.element(selector).toHaveValue("card");
});

test("shows Portuguese account and activity loading, errors, and retry controls", async () => {
  const accountRequest = Promise.withResolvers<AccountsResponse>();
  const monthRequest = Promise.withResolvers<MonthReview>();
  let accountAttempts = 0;
  let monthAttempts = 0;
  await openReview(
    {
      listAccounts: () =>
        accountAttempts++ === 0 ? accountRequest.promise : Promise.resolve(accounts),
      readMonth: () => (monthAttempts++ === 0 ? monthRequest.promise : Promise.resolve(bankReview)),
    },
    ["pt"],
  );

  await expect.element(page.getByRole("status").getByText("Carregando contas…")).toBeVisible();
  accountRequest.reject(new Error("Unavailable"));
  await expect
    .element(page.getByRole("alert").getByText("Não foi possível carregar as contas."))
    .toBeVisible();
  const retry = page.getByRole("button", { name: "Tentar novamente" });
  await retry.click();
  await expect
    .element(page.getByRole("status").getByText("Carregando movimentações do mês…"))
    .toBeVisible();
  monthRequest.reject(new Error("Unavailable"));
  await expect
    .element(
      page.getByRole("alert").getByText("Não foi possível carregar as movimentações do mês."),
    )
    .toBeVisible();
  await retry.click();
  await expect.element(row("Internet payment")).toBeVisible();
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
});

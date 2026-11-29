import { createFinancesClient } from "@finances/client";
import { createFinancesI18n, FinancesI18nProvider } from "@finances/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { MonthlyReviewScreen } from "./features/monthly-review/screen.tsx";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Finances needs a root element.");

const i18n = await createFinancesI18n(navigator.languages);
const t = i18n.getFixedT(null, "finances");
document.documentElement.lang = i18n.language;
document.title = t("app.title");

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
createRoot(root).render(
  <FinancesI18nProvider i18n={i18n}>
    <QueryClientProvider client={queryClient}>
      <MonthlyReviewScreen client={createFinancesClient()} />
    </QueryClientProvider>
  </FinancesI18nProvider>,
);

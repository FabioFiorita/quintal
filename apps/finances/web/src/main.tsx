import { createFinancesClient } from "@finances/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { MonthlyReviewScreen } from "./features/monthly-review/screen.tsx";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Finances needs a root element.");

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
createRoot(root).render(
  <QueryClientProvider client={queryClient}>
    <MonthlyReviewScreen client={createFinancesClient()} />
  </QueryClientProvider>,
);

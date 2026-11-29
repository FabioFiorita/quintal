import { HelloClientProvider, type HelloClient } from "@hello/client";
import { HelloI18nProvider, type HelloI18n } from "@hello/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider, type RouterHistory } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen.ts";
import "./styles.css";

export function createHelloRouter(history?: RouterHistory) {
  return createRouter({ routeTree, history });
}

export function createHelloQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

export function HelloWeb({
  client,
  i18n,
  queryClient,
  router,
}: {
  client: HelloClient;
  i18n: HelloI18n;
  queryClient: QueryClient;
  router: ReturnType<typeof createHelloRouter>;
}) {
  return (
    <HelloI18nProvider i18n={i18n}>
      <HelloClientProvider client={client}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </HelloClientProvider>
    </HelloI18nProvider>
  );
}

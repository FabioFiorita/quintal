import { HelloClientProvider, type HelloClient } from "@hello/client";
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
  queryClient,
  router,
}: {
  client: HelloClient;
  queryClient: QueryClient;
  router: ReturnType<typeof createHelloRouter>;
}) {
  return (
    <HelloClientProvider client={client}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </HelloClientProvider>
  );
}

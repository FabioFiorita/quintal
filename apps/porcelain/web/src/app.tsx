import { PorcelainClientProvider, useLiveUpdates, type PorcelainClient } from "@porcelain/client";
import type { Locale } from "@quintal/i18n/locales";
import { QueryClientProvider, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  createRouter,
  parseSearchWith,
  RouterProvider,
  stringifySearchWith,
} from "@tanstack/react-router";
import { Gate } from "./features/pairing/gate.tsx";
import { LanguageProvider } from "./language.tsx";
import { routeTree } from "./routeTree.gen.ts";
import "./theme.css";

const asWritten = (value: string) => value;

const router = createRouter({
  routeTree,
  parseSearch: parseSearchWith(asWritten),
  stringifySearch: stringifySearchWith(String),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

export function PorcelainWeb({
  client,
  queries,
  locale,
  linkRefused,
}: {
  client: PorcelainClient;
  queries: QueryClient;
  locale: Locale;
  linkRefused: boolean;
}) {
  return (
    <LanguageProvider locale={locale}>
      <PorcelainClientProvider value={client}>
        <QueryClientProvider client={queries}>
          <Gate linkRefused={linkRefused}>
            <Live />
          </Gate>
        </QueryClientProvider>
      </PorcelainClientProvider>
    </LanguageProvider>
  );
}

function Live() {
  useLiveUpdates(useQueryClient());
  return <RouterProvider router={router} />;
}

import { AccountClientProvider, type PorcelainAccountClient } from "@porcelain/client/account";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { LanguageProvider, useLanguageChoice } from "@/language.tsx";
import { useDocumentLanguage } from "@/ui/hooks/use-document-language.ts";
import { router } from "./router.tsx";
import "../theme.css";

export function AccountWeb({
  client,
  queries,
}: {
  client: PorcelainAccountClient;
  queries: QueryClient;
}) {
  const { locale } = useLanguageChoice();
  useDocumentLanguage(locale);
  return (
    <LanguageProvider locale={locale}>
      <AccountClientProvider value={client}>
        <QueryClientProvider client={queries}>
          <RouterProvider router={router} context={{ client, queries }} />
        </QueryClientProvider>
      </AccountClientProvider>
    </LanguageProvider>
  );
}

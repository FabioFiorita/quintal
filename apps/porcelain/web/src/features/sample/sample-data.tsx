import { createPorcelainQueries, PorcelainClientProvider } from "@porcelain/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import { createSampleClient, type SampleAdditions } from "./sample-client.ts";

export function SampleData({
  additions,
  children,
}: {
  additions?: SampleAdditions;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const [client] = useState(() => createSampleClient(t, additions));
  const [queries] = useState(createPorcelainQueries);
  return (
    <PorcelainClientProvider value={client}>
      <QueryClientProvider client={queries}>{children}</QueryClientProvider>
    </PorcelainClientProvider>
  );
}

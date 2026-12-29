import { createPorcelainQueries, PorcelainClientProvider } from "@porcelain/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { daemonAddress } from "@/connection.ts";
import { useLanguage } from "@/language.tsx";
import { createSampleClient, type SampleAdditions } from "@porcelain/client/sample";

export function SampleData({
  additions,
  children,
}: {
  additions?: SampleAdditions;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const [client] = useState(() => createSampleClient(t, daemonAddress, additions));
  const [queries] = useState(createPorcelainQueries);
  return (
    <PorcelainClientProvider value={client}>
      <QueryClientProvider client={queries}>{children}</QueryClientProvider>
    </PorcelainClientProvider>
  );
}

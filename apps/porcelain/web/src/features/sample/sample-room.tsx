import { createPorcelainQueries, PorcelainClientProvider } from "@porcelain/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { WelcomeBar } from "@/features/welcome/welcome-bar.tsx";
import { useLanguage } from "@/language.tsx";
import { Guide } from "./guide.tsx";
import { createSampleClient } from "./sample-client.ts";

export function SampleRoom({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const [client] = useState(() => createSampleClient(t));
  const [queries] = useState(createPorcelainQueries);
  return (
    <PorcelainClientProvider value={client}>
      <QueryClientProvider client={queries}>
        <div className="flex h-dvh flex-col bg-background">
          <WelcomeBar step="try" />
          <Guide />
          <div className="min-h-0 flex-1 wide:pl-2">{children}</div>
        </div>
      </QueryClientProvider>
    </PorcelainClientProvider>
  );
}

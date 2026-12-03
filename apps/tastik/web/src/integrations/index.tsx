import { createContext, useContext, type ReactNode } from "react";
import type { Integrations } from "./startup.ts";

const IntegrationsContext = createContext<Integrations | undefined>(undefined);

export function IntegrationsProvider({
  integrations,
  children,
}: {
  integrations: Integrations;
  children: ReactNode;
}) {
  return <IntegrationsContext value={integrations}>{children}</IntegrationsContext>;
}

export function useIntegrations(): Integrations {
  const integrations = useContext(IntegrationsContext);
  if (!integrations) throw new Error("Wrap the app in IntegrationsProvider.");
  return integrations;
}

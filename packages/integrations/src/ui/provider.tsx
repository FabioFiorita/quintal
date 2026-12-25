import { createContext, use, type ReactNode } from "react";

export function createIntegrationsContext<Integrations>() {
  const IntegrationsContext = createContext<Integrations | undefined>(undefined);

  function IntegrationsProvider({
    integrations,
    children,
  }: {
    integrations: Integrations;
    children: ReactNode;
  }) {
    return <IntegrationsContext value={integrations}>{children}</IntegrationsContext>;
  }

  function useIntegrations(): Integrations {
    const integrations = use(IntegrationsContext);
    if (!integrations) throw new Error("Wrap the app in IntegrationsProvider.");
    return integrations;
  }

  return { IntegrationsProvider, useIntegrations };
}

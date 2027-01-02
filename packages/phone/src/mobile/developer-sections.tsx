import type { ComponentType } from "react";
import { integrationHooks, type AppIntegrations } from "./app-integrations.tsx";
import type { AppEventSchemas } from "./app-events.ts";

interface DeveloperTools {
  Section: ComponentType;
}

const { useIntegrations } = integrationHooks<
  AppIntegrations<AppEventSchemas> & {
    devTools?: DeveloperTools;
    importDevTools?: DeveloperTools;
  }
>();

export function DeveloperSections() {
  const { devTools, importDevTools, startingPoints } = useIntegrations();
  return (
    <>
      {startingPoints ? <startingPoints.Section /> : null}
      {devTools ? <devTools.Section /> : null}
      {importDevTools ? <importDevTools.Section /> : null}
    </>
  );
}

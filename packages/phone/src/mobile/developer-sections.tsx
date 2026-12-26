import { useSharedIntegrations } from "./integrations.tsx";

export function DeveloperSections() {
  const { devTools, importDevTools, startingPoints } = useSharedIntegrations();
  return (
    <>
      {startingPoints ? <startingPoints.Section /> : null}
      {devTools ? <devTools.Section /> : null}
      {importDevTools ? <importDevTools.Section /> : null}
    </>
  );
}

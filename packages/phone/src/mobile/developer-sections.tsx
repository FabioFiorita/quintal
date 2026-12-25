import { useSharedIntegrations } from "./integrations.tsx";

export function DeveloperSections() {
  const { devTools, importDevTools } = useSharedIntegrations();
  return (
    <>
      {devTools ? <devTools.Section /> : null}
      {importDevTools ? <importDevTools.Section /> : null}
    </>
  );
}

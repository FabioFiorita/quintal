/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_POSTHOG_KEY?: string;
  readonly VITE_TASTIK_INTEGRATIONS?: "local" | "development";
  readonly VITE_TASTIK_API?: string;
  readonly VITE_TASTIK_SAMPLES?: string;
  readonly VITE_REVENUECAT_KEY?: string;
  readonly VITE_REVENUECAT_PREVIEW_OFFERING?: string;
}

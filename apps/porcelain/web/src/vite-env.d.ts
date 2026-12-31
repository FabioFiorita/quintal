/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_POSTHOG_KEY?: string;
  readonly VITE_PORCELAIN_INTEGRATIONS?: "local" | "preview";
  readonly VITE_PORCELAIN_SAMPLES?: string;
}

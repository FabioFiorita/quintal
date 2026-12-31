/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_POSTHOG_KEY?: string;
  readonly PUBLIC_PORCELAIN_INTEGRATIONS?: string;
}

interface Window {
  __porcelain?: { analytics: () => unknown[]; errors: () => unknown[] };
}

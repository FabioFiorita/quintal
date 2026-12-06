/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_POSTHOG_KEY?: string;
  readonly PUBLIC_CAPSHUG_INTEGRATIONS?: string;
}

interface Window {
  __capshug?: { analytics: () => unknown[]; errors: () => unknown[] };
}

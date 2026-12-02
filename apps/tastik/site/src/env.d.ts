/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_POSTHOG_KEY?: string;
  readonly PUBLIC_TASTIK_INTEGRATIONS?: string;
}

interface Window {
  __tastik?: { analytics: () => unknown[]; errors: () => unknown[] };
}

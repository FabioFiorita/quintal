import type { FirstRun } from "./first-run.ts";

export function createLocalFirstRun({ onboarded = false }: { onboarded?: boolean } = {}) {
  let seen = onboarded;
  const firstRun: FirstRun = {
    onboarded: async () => seen,
    markOnboarded: async () => {
      seen = true;
    },
    forget: async () => {
      seen = false;
    },
  };
  return { firstRun, onboarded: () => seen };
}

import type { FirstRun } from "./first-run.ts";

export function createLocalFirstRun({ onboarded = false }: { onboarded?: boolean } = {}) {
  let seen = onboarded;
  const firstRun: FirstRun = {
    onboarded: async () => seen,
    markOnboarded: async () => {
      seen = true;
    },
  };
  return { firstRun, onboarded: () => seen };
}

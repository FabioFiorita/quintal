import type { FirstRun } from "./first-run.ts";

export function createLocalFirstRun({
  onboarded = false,
  aiNoticeSeen = false,
}: { onboarded?: boolean; aiNoticeSeen?: boolean } = {}) {
  let seen = onboarded;
  let noticed = aiNoticeSeen;
  const firstRun: FirstRun = {
    onboarded: async () => seen,
    markOnboarded: async () => {
      seen = true;
    },
    forget: async () => {
      seen = false;
    },
    aiNoticeSeen: async () => noticed,
    markAiNoticeSeen: async () => {
      noticed = true;
    },
  };
  return { firstRun, onboarded: () => seen, aiNoticeSeen: () => noticed };
}

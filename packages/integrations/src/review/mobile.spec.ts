import { describe, vi } from "vitest";
import { createExpoStoreReview } from "./mobile.ts";
import { testStoreReview } from "./testing.ts";

const phone = vi.hoisted(() => {
  const state = { available: true, requests: 0 };
  return {
    state,
    module: {
      isAvailableAsync: async () => state.available,
      requestReview: async () => {
        state.requests += 1;
      },
    },
    reset(available: boolean) {
      Object.assign(state, { available, requests: 0 });
    },
  };
});

vi.mock("expo-store-review", () => phone.module);

describe("phone store review", () => {
  testStoreReview(({ available }) => {
    phone.reset(available);
    return { review: createExpoStoreReview(), requests: () => phone.state.requests };
  });
});

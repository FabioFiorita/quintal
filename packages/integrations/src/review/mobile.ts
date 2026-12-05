import { isAvailableAsync, requestReview } from "expo-store-review";
import type { StoreReview } from "./review.ts";

export function createExpoStoreReview(): StoreReview {
  return {
    isAvailable: () => isAvailableAsync(),
    requestReview: () => requestReview(),
  };
}

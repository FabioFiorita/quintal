import type { StoreReview } from "./review.ts";

export interface LocalStoreReviewOptions {
  readonly available?: boolean;
}

export function createLocalStoreReview({ available = true }: LocalStoreReviewOptions = {}) {
  let isAvailable = available;
  let requests = 0;

  const review: StoreReview = {
    isAvailable: async () => isAvailable,
    async requestReview() {
      requests += 1;
    },
  };

  return {
    review,
    requests: () => requests,
    setAvailable(next: boolean) {
      isAvailable = next;
    },
  };
}

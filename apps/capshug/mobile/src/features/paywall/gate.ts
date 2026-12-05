import { useSubscription } from "@capshug/client";
import { openPaywall } from "./refusal.ts";

export function useLapsed() {
  return useSubscription().data?.active === false;
}

export function useWhenSubscribed() {
  const lapsed = useLapsed();
  return function whenSubscribed<Args extends unknown[]>(action: (...args: Args) => unknown) {
    return (...args: Args) => {
      if (lapsed) openPaywall();
      else action(...args);
    };
  };
}

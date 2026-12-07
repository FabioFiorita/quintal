import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useWhenSubscribed } from "../paywall/gate.ts";

export function useOpenTakeAsNeeded() {
  const router = useRouter();
  return useWhenSubscribed()((medicine: Medicine) =>
    router.navigate(`/medicines/${medicine.id}/take`),
  );
}

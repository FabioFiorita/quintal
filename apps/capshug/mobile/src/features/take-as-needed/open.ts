import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useTrackingAccess } from "../paywall/gate.ts";

export function useOpenTakeAsNeeded() {
  const router = useRouter();
  return useTrackingAccess().track((medicine: Medicine) =>
    router.navigate(`/medicines/${medicine.id}/take`),
  );
}

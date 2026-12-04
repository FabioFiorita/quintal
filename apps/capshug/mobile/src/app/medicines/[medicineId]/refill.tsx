import { useLocalSearchParams } from "expo-router";
import { RefillScreen } from "../../../features/refill/screen.tsx";

export default function RefillRoute() {
  const { medicineId } = useLocalSearchParams<{ medicineId: string }>();
  return <RefillScreen medicineId={medicineId} />;
}

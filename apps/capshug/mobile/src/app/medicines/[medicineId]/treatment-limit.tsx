import { useLocalSearchParams } from "expo-router";
import { TreatmentLimitScreen } from "../../../features/treatment-limit/screen.tsx";

export default function TreatmentLimitRoute() {
  const { medicineId } = useLocalSearchParams<{ medicineId: string }>();
  return <TreatmentLimitScreen medicineId={medicineId} />;
}

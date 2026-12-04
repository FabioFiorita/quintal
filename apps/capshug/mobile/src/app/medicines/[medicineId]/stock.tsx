import { useLocalSearchParams } from "expo-router";
import { CorrectStockScreen } from "../../../features/correct-stock/screen.tsx";

export default function CorrectStockRoute() {
  const { medicineId } = useLocalSearchParams<{ medicineId: string }>();
  return <CorrectStockScreen medicineId={medicineId} />;
}

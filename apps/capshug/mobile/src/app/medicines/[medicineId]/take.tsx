import { useLocalSearchParams } from "expo-router";
import { TakeAsNeededScreen } from "../../../features/take-as-needed/screen.tsx";

export default function TakeAsNeededRoute() {
  const { medicineId } = useLocalSearchParams<{ medicineId: string }>();
  return <TakeAsNeededScreen medicineId={medicineId} />;
}

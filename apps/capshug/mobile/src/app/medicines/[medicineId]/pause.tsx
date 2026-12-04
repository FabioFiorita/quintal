import { useLocalSearchParams } from "expo-router";
import { PauseUntilScreen } from "../../../features/pause-until/screen.tsx";

export default function PauseUntilRoute() {
  const { medicineId } = useLocalSearchParams<{ medicineId: string }>();
  return <PauseUntilScreen medicineId={medicineId} />;
}

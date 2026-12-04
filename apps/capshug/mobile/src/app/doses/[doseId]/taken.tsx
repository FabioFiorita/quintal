import { useLocalSearchParams } from "expo-router";
import { TookItScreen } from "../../../features/took-it/screen.tsx";

export default function TookItRoute() {
  const { doseId } = useLocalSearchParams<{ doseId: string }>();
  return <TookItScreen doseId={doseId} />;
}

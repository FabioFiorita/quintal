import { useLocalSearchParams } from "expo-router";
import { EditDoseScreen } from "../../../../features/edit-dose/screen.tsx";

export default function EditDoseRoute() {
  const { date, doseId } = useLocalSearchParams<{ date: string; doseId: string }>();
  return <EditDoseScreen date={date} doseId={doseId} />;
}

import { useLocalSearchParams } from "expo-router";
import { EditRefillScreen } from "../../../../features/edit-refill/screen.tsx";

export default function EditRefillRoute() {
  const { date, refillId } = useLocalSearchParams<{ date: string; refillId: string }>();
  return <EditRefillScreen date={date} refillId={refillId} />;
}

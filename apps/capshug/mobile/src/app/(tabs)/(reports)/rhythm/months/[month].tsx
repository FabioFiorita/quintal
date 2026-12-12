import { useLocalSearchParams } from "expo-router";
import { RhythmMonthScreen } from "../../../../../features/rhythm-month/screen.tsx";

export default function RhythmMonthRoute() {
  const { month } = useLocalSearchParams<{ month: string }>();
  return <RhythmMonthScreen month={month} />;
}

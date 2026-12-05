import { useLocalSearchParams } from "expo-router";
import { MedicinePageScreen } from "../../../../features/medicine-page/screen.tsx";

export default function MedicinePageRoute() {
  const { medicineId } = useLocalSearchParams<{ medicineId: string }>();
  return <MedicinePageScreen medicineId={medicineId} />;
}

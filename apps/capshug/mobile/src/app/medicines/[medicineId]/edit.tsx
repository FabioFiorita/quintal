import { useLocalSearchParams } from "expo-router";
import { EditMedicineScreen } from "../../../features/edit-medicine/screen.tsx";

export default function EditMedicineRoute() {
  const { medicineId } = useLocalSearchParams<{ medicineId: string }>();
  return <EditMedicineScreen medicineId={medicineId} />;
}

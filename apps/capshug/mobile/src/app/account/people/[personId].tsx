import { useLocalSearchParams } from "expo-router";
import { PersonScreen } from "../../../features/people/person-screen.tsx";

export default function PersonRoute() {
  const { personId } = useLocalSearchParams<{ personId: string }>();
  return <PersonScreen personId={personId} />;
}

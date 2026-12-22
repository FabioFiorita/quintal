import { useLocalSearchParams } from "expo-router";
import { OrganizeScreen } from "../../../features/organize/screen.tsx";

export default function OrganizeRoute() {
  const { listId, item } = useLocalSearchParams<{ listId: string; item?: string }>();
  return <OrganizeScreen listId={listId} itemId={item} />;
}

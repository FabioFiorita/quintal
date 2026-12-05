import { useLocalSearchParams } from "expo-router";
import { MembersScreen } from "../../../features/sharing/members.tsx";

export default function MembersRoute() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  return <MembersScreen listId={listId} />;
}

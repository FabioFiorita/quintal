import { useLocalSearchParams } from "expo-router";
import { RhythmChapterScreen } from "../../../../features/rhythm-chapter/screen.tsx";

export default function RhythmChapterRoute() {
  const { milestone } = useLocalSearchParams<{ milestone: string }>();
  return <RhythmChapterScreen milestone={Number(milestone)} />;
}

import { sampleRound, sampleRoundLasts } from "@porcelain/client";
import { View } from "react-native";
import { useBeats, useLoop } from "../../ui/index.ts";
import { SampleReview } from "./sample-review.tsx";

const SampleRound = sampleRound(SampleReview, useBeats);

export function PromiseLoop() {
  const round = useLoop(sampleRoundLasts);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SampleRound key={round} />
    </View>
  );
}

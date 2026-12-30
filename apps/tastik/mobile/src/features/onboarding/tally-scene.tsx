import { ScenePanel } from "@quintal/onboarding/mobile";
import { View } from "react-native";
import { Tally } from "../../ui/index.ts";

export function TallyScene() {
  return (
    <ScenePanel>
      <View className="items-center">
        <Tally count={5} width={96} />
      </View>
    </ScenePanel>
  );
}

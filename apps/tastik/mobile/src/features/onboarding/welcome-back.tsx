import { ScenePanel } from "@quintal/onboarding/mobile";
import { View } from "react-native";
import { Tally } from "../../ui/index.ts";
import { CreateAccountForm } from "../account/screens.tsx";
import { WelcomeBack } from "../import/screens.ts";

export function WelcomeBackScreen() {
  return (
    <WelcomeBack
      scene={<TallyScene />}
      newIcons={["devices", "shared", "smartAdd"]}
      Account={CreateAccountForm}
    />
  );
}

function TallyScene() {
  return (
    <ScenePanel>
      <View className="items-center">
        <Tally count={5} width={96} />
      </View>
    </ScenePanel>
  );
}

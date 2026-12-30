import { CreateAccountForm } from "../account/screens.tsx";
import { WelcomeBack } from "../import/screens.ts";
import { TallyScene } from "./tally-scene.tsx";

export function WelcomeBackScreen() {
  return (
    <WelcomeBack
      scene={<TallyScene />}
      newIcons={["devices", "shared", "smartAdd"]}
      Account={CreateAccountForm}
    />
  );
}

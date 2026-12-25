import { WelcomeBack } from "../import/screens.ts";
import { CreateAccountForm } from "../account/screens.tsx";
import { HeartScene } from "./scenes.tsx";

export function WelcomeBackScreen() {
  return (
    <WelcomeBack
      scene={<HeartScene />}
      newIcons={["sync", "camera", "file"]}
      Account={CreateAccountForm}
    />
  );
}

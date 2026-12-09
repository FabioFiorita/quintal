import type { SceneProps } from "@quintal/onboarding/mobile";
import type { TastikOnboarding } from "@tastik/client";
import { PromiseLoop } from "./promise-loop.tsx";
import { SettingUpScene } from "./setting-up.tsx";
import { TryListScene } from "./try-list.tsx";

export function onboardingScene({ step, answers }: SceneProps<TastikOnboarding>) {
  switch (step) {
    case "promise":
      return <PromiseLoop />;
    case "demo":
      return <TryListScene name={answers.lists_most?.[0] ?? "groceries"} />;
    case "setting_up":
      return <SettingUpScene name={answers.lists_most?.[0] ?? "groceries"} />;
    default:
      return null;
  }
}

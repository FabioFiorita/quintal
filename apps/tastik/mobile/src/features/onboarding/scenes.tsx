import type { SceneProps } from "@quintal/onboarding/mobile";
import { firstListName, type TastikOnboarding } from "@tastik/client";
import { PromiseLoop } from "./promise-loop.tsx";
import { TryListScene } from "./try-list.tsx";

export function onboardingScene({ step, answers }: SceneProps<TastikOnboarding>) {
  switch (step) {
    case "promise":
      return <PromiseLoop />;
    case "demo":
      return <TryListScene name={firstListName(answers)} />;
    default:
      return null;
  }
}

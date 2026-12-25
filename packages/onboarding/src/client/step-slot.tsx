import type { looseProps } from "../contracts/screen.ts";
import type { useJourney } from "./use-journey.ts";

export function StepSlot({
  slots: { Demo, Tip, Reveal, Form, Account },
  run: {
    step,
    journey: { answers, checked },
    account,
  },
}: {
  slots: ReturnType<typeof looseProps>["slots"];
  run: ReturnType<typeof useJourney>;
}) {
  switch (step.kind) {
    case "demo":
      return Demo ? <Demo checked={checked} answers={answers} /> : null;
    case "tip":
      return Tip ? <Tip step={step.id} answers={answers} /> : null;
    case "reveal":
      return Reveal ? <Reveal answers={answers} /> : null;
    case "form":
      return Form ? <Form step={step.id} answers={answers} checked={checked} /> : null;
    case "account":
      return <Account answers={answers} {...account} />;
    default:
      return null;
  }
}

import { TryReviewProvider, type FirstRunAnswers } from "@porcelain/client";
import { TryReviewScene } from "./try-review.tsx";

export { howItGoes } from "@porcelain/client";
export { LanguageProvider } from "../../language.tsx";
export { HowItGoes } from "./how-it-goes.tsx";

export function TryReview({ answers }: { answers: FirstRunAnswers }) {
  return (
    <TryReviewProvider>
      <TryReviewScene answers={answers} />
    </TryReviewProvider>
  );
}

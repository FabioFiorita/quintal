import { useTryReview, type PorcelainOnboarding } from "@porcelain/client";
import type { SceneProps } from "@quintal/onboarding/web";
import { Bubble, BubbleContent } from "@quintal/ui/shadcn/bubble";
import { Spinner } from "@quintal/ui/shadcn/spinner";
import { FormProblem } from "@quintal/ui/web";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { SendIcon } from "@/ui/icons.ts";
import { SampleReview } from "./sample-review.tsx";

export function TryReviewScene({ answers }: SceneProps<PorcelainOnboarding>) {
  const { t } = useLanguage();
  const { stage, review, waiting, send } = useTryReview(t, answers);
  return (
    <SampleReview {...review}>
      {stage === "opened" ? (
        <Button onClick={send} className="w-fit">
          <SendIcon aria-hidden="true" />
          {t("onboarding.sample.send")}
        </Button>
      ) : (
        <div className="grid gap-2 text-sm" aria-live="polite">
          <Bubble align="end" className="justify-self-end">
            <BubbleContent>{t("onboarding.sample.ask")}</BubbleContent>
          </Bubble>
          {stage === "answered" ? (
            <Bubble variant="muted">
              <BubbleContent>{t("onboarding.sample.answer")}</BubbleContent>
            </Bubble>
          ) : (
            <p className="flex min-h-9 items-center gap-2 text-muted-foreground">
              <Spinner aria-hidden="true" />
              {waiting}
            </p>
          )}
        </div>
      )}
    </SampleReview>
  );
}

import {
  sampleCode,
  sampleReviewWords,
  sampleSteps,
  type SampleReviewProps,
  wrongStep,
} from "@porcelain/client";
import { ScenePanel } from "@quintal/onboarding/web";
import { useLanguage } from "../../language.tsx";
import { CodePeek } from "../../ui/code/code-peek.tsx";
import { ChevronRightIcon, FileDiffIcon } from "../../ui/icons.ts";
import { StatusMark } from "../../ui/status-mark.tsx";

const row = "flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left";

export function SampleReview({ marks, alert, onOpen, children }: SampleReviewProps) {
  const { t } = useLanguage();
  const { title, steps } = sampleReviewWords(t);
  const right = marks[wrongStep] === "right";
  const { code, tokens } = right ? sampleCode.fixed : sampleCode.wrong;
  return (
    <ScenePanel>
      <div className="flex min-h-8 items-center gap-2.5">
        <FileDiffIcon aria-hidden="true" className="size-5 text-muted-foreground" />
        <span className="flex-1 truncate font-medium">{title}</span>
      </div>
      <ul className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        {sampleSteps.map((step) => {
          const words = (
            <>
              <StatusMark
                key={marks[step]}
                mark={marks[step]}
                className="size-5 animate-in duration-300 zoom-in-50 motion-reduce:animate-none"
              />
              <span className="flex-1">{steps[step]}</span>
            </>
          );
          return (
            <li key={step} className="border-b last:border-b-0">
              {step === wrongStep && onOpen ? (
                <button
                  type="button"
                  aria-expanded={alert === "shown"}
                  onClick={onOpen}
                  className={`${row} cursor-pointer hover:bg-hover`}
                >
                  {words}
                  <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                </button>
              ) : (
                <div className={row}>{words}</div>
              )}
              {step === wrongStep && alert !== "closed" ? (
                <div
                  data-waiting={alert === "waiting" || undefined}
                  className="grid gap-3 px-4 pb-4 transition-[opacity,translate] duration-300 ease-out data-waiting:invisible data-waiting:-translate-y-1 data-waiting:opacity-0"
                >
                  <p className={right ? "text-sm text-celadon-ink" : "text-sm text-amber-ink"}>
                    {t(right ? "onboarding.sample.fixed" : "onboarding.sample.alert")}
                  </p>
                  <CodePeek code={code} tokens={tokens} cited={right ? "celadon" : "amber"} />
                  {children}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </ScenePanel>
  );
}

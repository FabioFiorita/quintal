import {
  doubtfulClaim,
  sampleClaims,
  sampleCode,
  sampleReviewWords,
  type SampleReviewProps,
} from "@porcelain/client";
import { ScenePanel } from "@quintal/onboarding/web";
import { cn } from "cn";
import { useLanguage } from "@/language.tsx";
import { CodePeek } from "@/ui/code/code-peek.tsx";
import { ChevronRightIcon, FileDiffIcon } from "@/ui/icons.ts";
import { StatusMark } from "@/ui/status-mark.tsx";

const row = "flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left";

export function SampleReview({ marks, proof, onOpen, children }: SampleReviewProps) {
  const { t } = useLanguage();
  const { title, claims } = sampleReviewWords(t);
  const proven = marks[doubtfulClaim] === "proven";
  const { code, tokens } = proven ? sampleCode.fixed : sampleCode.wrong;
  return (
    <ScenePanel>
      <div className="flex min-h-8 items-center gap-2.5">
        <FileDiffIcon aria-hidden="true" className="size-5 text-muted-foreground" />
        <span className="flex-1 truncate font-medium">{title}</span>
      </div>
      <ul className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        {sampleClaims.map((claim) => {
          const words = (
            <>
              <StatusMark
                key={marks[claim]}
                mark={marks[claim]}
                className="size-5 animate-in duration-300 zoom-in-50 motion-reduce:animate-none"
              />
              <span className="flex-1">{claims[claim]}</span>
            </>
          );
          return (
            <li key={claim} className="border-b last:border-b-0">
              {claim === doubtfulClaim && onOpen ? (
                <button
                  type="button"
                  aria-expanded={proof === "shown"}
                  onClick={onOpen}
                  className={cn(row, "cursor-pointer hover:bg-hover")}
                >
                  {words}
                  <ChevronRightIcon
                    aria-hidden="true"
                    className={cn(
                      "size-4 text-muted-foreground transition-transform",
                      proof === "shown" && "rotate-90",
                    )}
                  />
                </button>
              ) : (
                <div className={row}>{words}</div>
              )}
              {claim === doubtfulClaim && proof !== "closed" ? (
                <div
                  className={cn(
                    "grid gap-3 px-4 pb-4 transition-[opacity,translate] duration-300 ease-out",
                    proof === "waiting" && "invisible -translate-y-1 opacity-0",
                  )}
                >
                  <p className={cn("text-sm", proven ? "text-celadon-ink" : "text-amber-ink")}>
                    {t(proven ? "onboarding.sample.proven" : "onboarding.sample.doubt")}
                  </p>
                  <CodePeek code={code} tokens={tokens} cited={proven ? "celadon" : "amber"} />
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

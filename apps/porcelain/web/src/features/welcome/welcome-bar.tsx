import type { TranslationKey } from "@porcelain/i18n";
import { Link } from "@tanstack/react-router";
import { ThemeMenu } from "@/features/theme-menu.tsx";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { CheckIcon, XIcon } from "@/ui/icons.ts";
import { Logo } from "@/ui/logo.tsx";
import { useIntroduced } from "./introduced.ts";

const steps = ["try", "repository", "question"] as const;
type Step = (typeof steps)[number];

const names: Record<Step, TranslationKey> = {
  try: "welcome.step.try",
  repository: "welcome.step.repository",
  question: "welcome.step.question",
};

export function WelcomeBar({ step }: { step: Step }) {
  const { t } = useLanguage();
  const [, setIntroduced] = useIntroduced();
  const current = steps.indexOf(step);
  return (
    <header className="flex h-13 shrink-0 items-center gap-2 px-3 wide:pr-2 wide:pl-4 titlebar-inset:pl-21">
      <Logo className="size-6 shrink-0" />
      <span className="font-heading text-base font-semibold max-wide:sr-only">Porcelain</span>
      <ol
        aria-label={t("welcome.steps")}
        className="flex flex-1 items-center gap-1.5 pl-1 wide:justify-center wide:gap-3"
      >
        {steps.map((one, index) => (
          <li
            key={one}
            aria-current={one === step ? "step" : undefined}
            className="flex items-center gap-1.5 wide:gap-3"
          >
            {index > 0 ? (
              <span
                aria-hidden="true"
                className={`h-0.5 w-3 rounded-full wide:w-8 ${index <= current ? "bg-celadon" : "bg-groove"}`}
              />
            ) : null}
            <span className="flex items-center gap-2">
              <StepMark number={index + 1} done={index < current} open={one === step} />
              <span
                className={
                  one === step
                    ? "text-sm font-semibold"
                    : "text-sm text-muted-foreground max-wide:sr-only"
                }
              >
                {t(names[one])}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <ThemeMenu />
      <IconButton
        label={t("welcome.leave")}
        render={<Link to="/" />}
        onClick={() => setIntroduced("yes")}
      >
        <XIcon />
      </IconButton>
    </header>
  );
}

function StepMark({ number, done, open }: { number: number; done: boolean; open: boolean }) {
  const look = done
    ? "bg-celadon text-paper"
    : open
      ? "bg-foreground text-paper"
      : "bg-pick text-muted-foreground";
  return (
    <span
      aria-hidden="true"
      className={`grid size-5 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums transition-colors ${look}`}
    >
      {done ? <CheckIcon className="size-3" /> : number}
    </span>
  );
}

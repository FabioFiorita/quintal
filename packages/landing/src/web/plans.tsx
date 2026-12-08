import { cn } from "cn";
import type { LandingAction } from "./actions.tsx";
import { landing, primaryAction } from "./styles.ts";

export interface PlansCopy {
  title: string;
  yearly: { name: string; price: string; perMonth: string; badge: string };
  monthly: { name: string; price: string; note: string };
  includes: { title: string; features: readonly string[] };
  trial: { title: string; steps: readonly { when: string; what: string }[] };
  cancel: string;
  where: string;
}

const played =
  "[@media(scripting:enabled)]:[animation-play-state:paused] group-data-shown/play:[animation-play-state:running]";
const stepDelays = [
  "[animation-delay:150ms]",
  "[animation-delay:450ms]",
  "[animation-delay:750ms]",
];

export function Plans({ copy, action }: { copy: PlansCopy; action: LandingAction }) {
  return (
    <section className={landing.section} aria-labelledby="price-title" id="price">
      <h2 id="price-title" className={cn(landing.heading, "max-w-[18ch]")}>
        {copy.title}
      </h2>
      <div className="mt-10 grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] xl:items-start xl:gap-10">
        <div className="grid gap-4">
          <div className="rounded-2xl bg-card p-6 text-card-foreground ring-2 ring-primary sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold">{copy.yearly.name}</h3>
              <p className="rounded-full bg-primary/12 px-3 py-1 text-sm font-semibold text-selected ring-1 ring-primary/25">
                {copy.yearly.badge}
              </p>
            </div>
            <p className="mt-3 text-[clamp(30px,5vw,40px)] leading-tight font-bold tracking-[-0.02em]">
              {copy.yearly.price}
            </p>
            <p className="mt-1 text-muted-foreground">{copy.yearly.perMonth}</p>
          </div>
          <div className="rounded-2xl bg-card p-6 text-card-foreground ring-1 ring-foreground/10 sm:p-7">
            <h3 className="text-lg font-semibold">{copy.monthly.name}</h3>
            <p className="mt-2 text-2xl font-bold tracking-[-0.01em]">{copy.monthly.price}</p>
            <p className="mt-1 text-muted-foreground">{copy.monthly.note}</p>
          </div>
          <div className="px-1">
            <p className="text-sm font-medium">{copy.includes.title}</p>
            <ul className="mt-2 grid gap-1.5 text-sm text-muted-foreground sm:grid-cols-2">
              {copy.includes.features.map((feature) => (
                <li
                  key={feature}
                  className="relative pl-4 before:absolute before:top-[calc(0.5lh-1px)] before:left-0 before:h-0.5 before:w-2 before:rounded-full before:bg-primary before:content-['']"
                >
                  {feature}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div
          className="group/play rounded-2xl bg-muted/50 p-6 ring-1 ring-foreground/5 sm:p-7"
          data-play=""
        >
          <h3 className="text-xl font-bold tracking-tight">{copy.trial.title}</h3>
          <ol className="relative mt-5 grid gap-5 before:absolute before:top-3 before:bottom-3 before:left-[11px] before:w-0.5 before:bg-border before:content-['']">
            {copy.trial.steps.map((step, index) => (
              <li
                key={step.when}
                className={cn(
                  "relative grid animate-arrive grid-cols-[24px_1fr] gap-x-4",
                  stepDelays[index],
                  played,
                )}
              >
                <span
                  className={cn(
                    "relative z-1 mt-0.5 size-6 rounded-full ring-4 ring-background",
                    index === 0 ? "bg-primary" : "border-2 border-primary/60 bg-card",
                  )}
                />
                <span>
                  <span className="block font-semibold">{step.when}</span>
                  <span className="block text-muted-foreground">{step.what}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-7 grid gap-2">
            <a
              className={cn(primaryAction, "w-full")}
              href={action.href}
              data-primary=""
              data-call-to-action="price"
              data-action={action.action}
            >
              {action.label}
            </a>
            <p className="text-center text-sm text-muted-foreground">{copy.cancel}</p>
          </div>
        </div>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">{copy.where}</p>
    </section>
  );
}

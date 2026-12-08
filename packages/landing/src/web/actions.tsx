import { cn } from "cn";
import type { CallToActionPlace } from "../contracts/index.ts";
import { primaryAction, secondaryAction } from "./styles.ts";

export interface LandingAction<Action extends string = string> {
  label: string;
  href: string;
  action: Action;
}

export function Actions({
  place,
  primary,
  secondary = [],
  note,
  centered = false,
}: {
  place: CallToActionPlace;
  primary: LandingAction;
  secondary?: readonly LandingAction[];
  note: string;
  centered?: boolean;
}) {
  return (
    <div className={cn("grid gap-3", centered && "justify-items-center text-center")}>
      <div
        className={cn("grid gap-2.5", centered ? "justify-items-center" : "justify-items-start")}
      >
        <a
          className={cn(primaryAction, "w-full sm:w-auto")}
          href={primary.href}
          data-primary=""
          data-call-to-action={place}
          data-action={primary.action}
        >
          {primary.label}
        </a>
        {secondary.length > 0 ? (
          <div className="flex w-full flex-wrap justify-center gap-2.5 sm:w-auto">
            {secondary.map((action) => (
              <a
                key={action.action}
                className={cn(secondaryAction, "max-sm:grow max-sm:px-3 max-sm:text-[15px]")}
                href={action.href}
                data-call-to-action={place}
                data-action={action.action}
              >
                {action.label}
              </a>
            ))}
          </div>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">{note}</p>
    </div>
  );
}

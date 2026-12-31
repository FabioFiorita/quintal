import { cn } from "cn";
import type { CallToActionPlace, LandingOffer } from "../contracts/index.ts";
import { PrimaryOffer } from "./offer.tsx";
import { secondaryAction } from "./styles.ts";

export function Actions({
  place,
  primary,
  secondary = [],
  note,
  centered = false,
}: {
  place: CallToActionPlace;
  primary: LandingOffer;
  secondary?: readonly LandingOffer[];
  note: string;
  centered?: boolean;
}) {
  return (
    <div className={cn("grid gap-3", centered && "justify-items-center text-center")}>
      <div
        className={cn("grid gap-2.5", centered ? "justify-items-center" : "justify-items-start")}
      >
        <PrimaryOffer place={place} offer={primary} className="w-full sm:w-auto" />
        {secondary.length > 0 ? (
          <div
            className={cn("flex w-full flex-wrap gap-2.5 sm:w-auto", centered && "justify-center")}
          >
            {secondary.map((offer) =>
              offer.href === undefined ? (
                <p
                  key={offer.label}
                  className={cn(
                    "w-full text-sm font-semibold text-selected",
                    centered && "text-center",
                  )}
                >
                  {offer.label}
                </p>
              ) : (
                <a
                  key={offer.label}
                  className={cn(secondaryAction, "max-sm:grow max-sm:px-3 max-sm:text-[15px]")}
                  href={offer.href}
                  data-call-to-action={place}
                  data-action={offer.action}
                >
                  {offer.label}
                </a>
              ),
            )}
          </div>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">{note}</p>
    </div>
  );
}

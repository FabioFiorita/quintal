import { cn } from "cn";
import type { CallToActionPlace, LandingOffer } from "../contracts/index.ts";
import { comingSoon, primaryAction } from "./styles.ts";

export function PrimaryOffer({
  place,
  offer,
  className,
}: {
  place: CallToActionPlace;
  offer: LandingOffer;
  className: string;
}) {
  if (offer.href === undefined) return <p className={comingSoon}>{offer.label}</p>;
  return (
    <a
      className={cn(primaryAction, className)}
      href={offer.href}
      data-primary=""
      data-call-to-action={place}
      data-action={offer.action}
    >
      {offer.label}
    </a>
  );
}

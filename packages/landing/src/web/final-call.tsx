import { cn } from "cn";
import type { LandingOffer } from "../contracts/index.ts";
import { Actions } from "./actions.tsx";
import { landing } from "./styles.ts";

export function FinalCall({
  icon,
  title,
  lead,
  primary,
  secondary,
  note,
}: {
  icon: string;
  title: string;
  lead?: string | undefined;
  primary: LandingOffer;
  secondary?: readonly LandingOffer[];
  note: string;
}) {
  return (
    <section className="border-t border-border bg-muted/50" aria-labelledby="final-title">
      <div
        className={cn(landing.wrap, "grid justify-items-center gap-4 py-16 text-center xl:py-24")}
      >
        <img
          className="size-14 rounded-2xl ring-1 ring-foreground/10"
          src={icon}
          alt=""
          width="56"
          height="56"
        />
        <h2 id="final-title" className={cn(landing.heading, "max-w-[20ch]")}>
          {title}
        </h2>
        {lead === undefined ? null : (
          <p className="max-w-lead text-lg text-muted-foreground">{lead}</p>
        )}
        <div className="mt-3">
          <Actions place="final" primary={primary} secondary={secondary} note={note} centered />
        </div>
      </div>
    </section>
  );
}

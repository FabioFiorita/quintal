import { cn } from "cn";
import type { LandingAction } from "../contracts/index.ts";
import { primaryAction } from "./styles.ts";

export function StickyBar({ action, note }: { action: LandingAction; note: string }) {
  return (
    <>
      <div
        className="fixed inset-x-0 bottom-0 z-10 translate-y-[110%] border-t border-border bg-background/92 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur-md transition-transform duration-300 ease-(--ease-settle) data-shown:translate-y-0 xl:hidden"
        data-sticky-bar=""
        inert
      >
        <a
          className={cn(primaryAction, "w-full")}
          href={action.href}
          data-call-to-action="sticky"
          data-action={action.action}
        >
          {action.label}
        </a>
        <p className="mt-1.5 text-center text-xs text-muted-foreground">{note}</p>
      </div>
      <div className="h-24 xl:hidden" aria-hidden="true" />
    </>
  );
}

import type { Shown } from "@porcelain/client";
import type { ReactNode } from "react";
import { useCounts } from "@/features/counts.ts";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { coversPage, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { ChevronLeftIcon } from "@/ui/icons.ts";
import { StatusMark } from "@/ui/status-mark.tsx";

export function Banner({ why, title, mark, children }: Shown & { children?: ReactNode }) {
  const { t } = useLanguage();
  const { place, pick, closeProof } = usePlace();
  const beside = useTwoPanes();
  const { proof } = place;
  const back =
    place.briefing === "behind"
      ? { label: t("briefing.back"), onClick: () => pick({ briefing: "open", proof }) }
      : coversPage(place) && !beside && { label: t("app.back"), onClick: closeProof };
  return (
    <div
      role="group"
      aria-label={t("proof.why")}
      className="flex min-h-11 shrink-0 items-center gap-2 border-b bg-raised px-3 py-1.5 wide:px-4"
    >
      {back ? (
        <IconButton {...back} className="-ml-1">
          <ChevronLeftIcon />
        </IconButton>
      ) : null}
      {mark ? <StatusMark mark={mark} /> : null}
      <p className="flex flex-1 items-baseline gap-2">
        <span className="shrink-0 text-muted-foreground">{why}</span>
        <span className="truncate font-semibold" title={title}>
          {title}
        </span>
      </p>
      {children}
    </div>
  );
}

export function PathLine({ path, children }: { path: string; children?: ReactNode }) {
  const cut = path.lastIndexOf("/") + 1;
  return (
    <div className="flex h-10 shrink-0 items-center gap-3 border-b bg-sunk pr-2 pl-4 text-xs">
      <p className="flex flex-1 font-mono" title={path}>
        <span className="truncate text-muted-foreground">{path.slice(0, cut)}</span>
        <span className="shrink-0">{path.slice(cut)}</span>
      </p>
      {children}
    </div>
  );
}

export function LineCounts({ additions, deletions }: { additions: number; deletions: number }) {
  const { format } = useCounts();
  if (additions + deletions === 0) return null;
  return (
    <span className="shrink-0 font-mono text-xs tabular-nums">
      <span className="text-added">+{format(additions)}</span>{" "}
      <span className="text-removed">−{format(deletions)}</span>
    </span>
  );
}

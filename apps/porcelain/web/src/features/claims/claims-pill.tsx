import { claimsToRead } from "@porcelain/client";
import type { Claim } from "@porcelain/contracts";
import { useCounts } from "@/features/counts.ts";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { Badge } from "@/ui/badge.tsx";
import { StatusMark } from "@/ui/status-mark.tsx";

export function ClaimsPill({ claims }: { claims: readonly Claim[] }) {
  const counts = useCounts();
  const { place, show } = usePlace();
  const { claims: read, waiting } = claimsToRead(claims);
  const [first] = read;
  if (!first) return null;
  return (
    <Badge
      tone={waiting > 0 ? "amber" : "quiet"}
      selected={shownIn(place) === "claim"}
      onClick={() => show({ claim: first.id })}
      className="rounded-full"
    >
      <StatusMark mark={first.status} className="size-3.5" />
      <span className={waiting > 0 ? "max-wide:sr-only" : undefined}>
        {counts.marks("claims", claims.length)}
      </span>
      {waiting > 0 ? <span className="font-normal">{counts.needYou(waiting)}</span> : null}
    </Badge>
  );
}

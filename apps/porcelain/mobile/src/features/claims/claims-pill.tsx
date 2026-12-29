import { claimsToRead } from "@porcelain/client";
import type { Claim } from "@porcelain/contracts";
import { Pill } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { usePlace } from "../topic/place.ts";

export function ClaimsPill({ claims }: { claims: readonly Claim[] }) {
  const counts = useCounts();
  const { prove } = usePlace();
  const { claims: read, waiting } = claimsToRead(claims);
  const [first] = read;
  if (!first) return null;
  const all = counts.marks("claims", claims.length);
  const asking = waiting > 0 ? counts.needYou(waiting) : "";
  return (
    <Pill
      icon={asking ? "alert" : "checked"}
      iconColor={asking ? "accent-amber-ink" : undefined}
      label={asking || all}
      accessibilityLabel={[all, asking].filter(Boolean).join(", ")}
      onPress={() => prove({ claim: first.id })}
    />
  );
}

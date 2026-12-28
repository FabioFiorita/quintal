import type { Claim } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";
import { ClaimCard } from "./claim-card.tsx";
import type { Claims } from "./use-claims.ts";

export function ClaimList({ claims, desk }: { claims: readonly Claim[]; desk: Claims }) {
  const { t } = useLanguage();
  if (claims.length === 0) return null;
  return (
    <ul aria-label={t("review.claims")} className="flex flex-col gap-0.5">
      {claims.map((claim) => (
        <ClaimCard key={claim.id} {...desk.cardOf(claim)} />
      ))}
    </ul>
  );
}

import { randomUUID } from "node:crypto";
import type { Claim, Decide, NewClaim } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";

export function claimOf({ store }: DaemonContext, topicId: string, claimId: string) {
  const claim = store.claims.find(topicId, claimId);
  if (!claim) throw new DaemonError("not_found");
  return claim;
}

export function changeClaim(
  context: DaemonContext,
  topicId: string,
  claimId: string,
  change: (claim: Claim) => Claim,
) {
  const { store } = context;
  store.changeTopic(topicId, () => {
    const claim = change(claimOf(context, topicId, claimId));
    store.claims.save(topicId, claimId, claim.sortOrder, claim);
  });
  return claimOf(context, topicId, claimId);
}

export function nextPosition(items: readonly { sortOrder: number }[]) {
  return Math.max(-1, ...items.map(({ sortOrder }) => sortOrder)) + 1;
}

export function addClaims({ store }: DaemonContext, topicId: string, added: readonly NewClaim[]) {
  store.changeTopic(topicId, () => {
    let position = nextPosition(store.claims.list(topicId));
    for (const { id = randomUUID(), sortOrder, ...claim } of added) {
      const before = store.claims.find(topicId, id);
      const order = sortOrder ?? before?.sortOrder ?? position++;
      const kept = before?.statement === claim.statement ? before : undefined;
      store.claims.save(topicId, id, order, {
        status: "unchecked",
        verdictNote: "",
        checkedAt: null,
        checkedHeadSha: null,
        ...kept,
        ...claim,
        citations: kept?.status === "proven" ? kept.citations : claim.citations,
        id,
        topicId,
        sortOrder: order,
      });
    }
  });
  return store.claims.list(topicId);
}

export function removeClaim({ store }: DaemonContext, topicId: string, claimId: string) {
  store.changeTopic(topicId, () => {
    if (!store.claims.remove(topicId, claimId)) throw new DaemonError("not_found");
  });
}

export function decide(
  context: DaemonContext,
  topicId: string,
  claimId: string,
  { choice, note }: Decide,
) {
  return changeClaim(context, topicId, claimId, (claim) => ({
    ...claim,
    decision: { choice, note, decidedAt: context.now() },
  }));
}

export function undecide(context: DaemonContext, topicId: string, claimId: string) {
  return changeClaim(context, topicId, claimId, ({ decision: _undone, ...claim }) => claim);
}

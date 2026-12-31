import { randomUUID } from "node:crypto";
import type { NewClaim } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { nextPosition } from "../../store.ts";

export function addClaims({ store }: DaemonContext, topicId: string, added: readonly NewClaim[]) {
  store.changeTopic(topicId, () => {
    let position = nextPosition(store.claims.list(topicId));
    for (const { id = randomUUID(), sortOrder, ...claim } of added) {
      const order = sortOrder ?? store.claims.find(topicId, id)?.sortOrder ?? position++;
      store.claims.save(topicId, id, order, { ...claim, id, topicId, sortOrder: order });
    }
  });
  return store.claims.list(topicId);
}

export function removeClaim({ store }: DaemonContext, topicId: string, claimId: string) {
  store.changeTopic(topicId, () => {
    if (!store.claims.remove(topicId, claimId)) throw new DaemonError("not_found");
  });
}

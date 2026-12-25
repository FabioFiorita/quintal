import type { ReceivedInvitation } from "@tastik/contracts";
import { useState } from "react";
import { refusedWith, tastik } from "../../product.ts";
import { useAcceptInvitation } from "./accept-invitation.ts";
import { useDeclineInvitation } from "./decline-invitation.ts";

export function useAnsweringInvitation(
  { id }: ReceivedInvitation,
  onAccepted: (listId: string) => void,
) {
  const named = (tastik.useSession().data?.account.name ?? "") !== "";
  const acceptance = useAcceptInvitation();
  const refusal = useDeclineInvitation();
  const [askingName, setAskingName] = useState(false);

  function accept() {
    setAskingName(false);
    void acceptance.mutateAsync(id).then(
      (list) => onAccepted(list.id),
      () => undefined,
    );
  }

  return {
    accept: () => (named ? accept() : setAskingName(true)),
    decline: () => refusal.mutate(id),
    accepting: acceptance.isPending,
    declining: refusal.isPending,
    busy: acceptance.isPending || refusal.isPending,
    error: acceptance.error ?? refusal.error,
    ownerHasNoPlan: refusedWith(acceptance.error, "owner_subscription_required"),
    askingName,
    onNamed: accept,
    leaveUnnamed: () => setAskingName(false),
  };
}

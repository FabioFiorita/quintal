import {
  useAcceptInvitation,
  useDeclineInvitation,
  useReceivedInvitations,
  useSession,
} from "@tastik/client";
import type { ReceivedInvitation } from "@tastik/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { DisplayNameForm } from "../account/display-name.tsx";
import { saveFailure } from "../saving.ts";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../ui/dialog.tsx";
import { ListBadge } from "../../ui/list-badge.tsx";
import { Button, FormProblem } from "@quintal/ui/web";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@quintal/ui/shadcn/item";

export function Invitations({ compact }: { compact?: boolean }) {
  const { t } = useLanguage();
  const invitations = useReceivedInvitations();
  if (!invitations.data?.length) return null;
  return (
    <section aria-labelledby="invitations" className={compact ? "grid gap-2 p-2" : "grid gap-2"}>
      <h2
        id="invitations"
        className={
          compact
            ? "px-1 text-xs font-medium text-sidebar-foreground/70"
            : "text-sm font-medium text-muted-foreground"
        }
      >
        {t("sharing.invitations")}
      </h2>
      <ul className="grid gap-2">
        {invitations.data.map((invitation) => (
          <InvitationRow key={invitation.id} invitation={invitation} compact={compact === true} />
        ))}
      </ul>
    </section>
  );
}

function InvitationRow({
  invitation,
  compact,
}: {
  invitation: ReceivedInvitation;
  compact: boolean;
}) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const named = (useSession().data?.account.name ?? "") !== "";
  const acceptance = useAcceptInvitation();
  const refusal = useDeclineInvitation();
  const [askingName, setAskingName] = useState(false);
  const busy = acceptance.isPending || refusal.isPending;
  const error = acceptance.error ?? refusal.error;
  const failure = error && saveFailure(error);
  const list = invitation.list.name;
  const accept = () =>
    void acceptance.mutateAsync(invitation.id).then(
      ({ id }) => navigate({ to: "/lists/$listId", params: { listId: id } }),
      () => undefined,
    );

  return (
    <li className="animate-arrive">
      <Item
        variant="outline"
        size={compact ? "sm" : "default"}
        className={compact ? "flex-wrap rounded-md bg-background" : "flex-wrap"}
      >
        {compact ? null : (
          <ItemMedia>
            <ListBadge glyph={invitation.list.icon} tone={invitation.list.color} />
          </ItemMedia>
        )}
        <ItemContent className="min-w-32">
          <ItemTitle className={compact ? undefined : "text-base"}>{list}</ItemTitle>
          <ItemDescription>
            {t("sharing.from", { name: invitation.from.name || invitation.from.email })}
          </ItemDescription>
        </ItemContent>
        <ItemActions className={compact ? "basis-full" : undefined}>
          <Button
            variant="outline"
            size={compact ? "sm" : "default"}
            type="button"
            aria-label={t("sharing.declineName", { list })}
            disabled={busy}
            loading={refusal.isPending}
            onClick={() => refusal.mutate(invitation.id)}
          >
            {t("sharing.decline")}
          </Button>
          <Button
            size={compact ? "sm" : "default"}
            type="button"
            aria-label={t("sharing.acceptName", { list })}
            disabled={busy}
            loading={acceptance.isPending}
            onClick={() => (named ? accept() : setAskingName(true))}
          >
            {t("sharing.accept")}
          </Button>
        </ItemActions>
      </Item>
      {failure ? (
        <FormProblem
          message={t(
            failure === "sharing.error.owner_subscription_required"
              ? "sharing.acceptAfterRenewal"
              : failure,
          )}
          className="px-1 pt-1"
        />
      ) : null}
      <Dialog open={askingName} onOpenChange={setAskingName}>
        <DialogContent closeLabel={t("app.close")}>
          <DialogHeader>
            <DialogTitle>{t("displayName.title")}</DialogTitle>
          </DialogHeader>
          <DisplayNameForm
            submit={t("sharing.nameContinue")}
            onSaved={() => {
              setAskingName(false);
              accept();
            }}
          />
        </DialogContent>
      </Dialog>
    </li>
  );
}

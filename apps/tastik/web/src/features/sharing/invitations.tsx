import {
  useAcceptInvitation,
  useDeclineInvitation,
  useReceivedInvitations,
  useSession,
} from "@tastik/client";
import type { ReceivedInvitation } from "@tastik/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { DisplayNameForm } from "../account/display-name.tsx";
import { saveFailure } from "../saving.ts";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../ui/dialog.tsx";
import { ListBadge } from "../../ui/list-badge.tsx";
import { Button } from "../../ui/shadcn/button.tsx";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "../../ui/shadcn/item.tsx";

export function Invitations() {
  const { t } = useLanguage();
  const invitations = useReceivedInvitations();
  if (!invitations.data?.length) return null;
  return (
    <section aria-labelledby="invitations" className="grid gap-2">
      <h2 id="invitations" className="text-sm font-medium text-muted-foreground">
        {t("sharing.invitations")}
      </h2>
      <ul className="grid gap-2">
        {invitations.data.map((invitation) => (
          <InvitationRow key={invitation.id} invitation={invitation} />
        ))}
      </ul>
    </section>
  );
}

function InvitationRow({ invitation }: { invitation: ReceivedInvitation }) {
  const { t } = useLanguage();
  const named = (useSession().data?.account.name ?? "") !== "";
  const acceptance = useAcceptInvitation();
  const refusal = useDeclineInvitation();
  const [askingName, setAskingName] = useState(false);
  const busy = acceptance.isPending || refusal.isPending;
  const failure = acceptance.error ?? refusal.error;
  const list = invitation.list.name;
  const accept = () => acceptance.mutate(invitation.id);

  return (
    <li className="animate-arrive">
      <Item variant="outline" className="flex-wrap">
        <ItemMedia>
          <ListBadge glyph={invitation.list.icon} tone={invitation.list.color} />
        </ItemMedia>
        <ItemContent className="min-w-32">
          <ItemTitle className="text-base">{list}</ItemTitle>
          <ItemDescription>
            {t("sharing.from", { name: invitation.from.name || invitation.from.email })}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button
            variant="outline"
            type="button"
            aria-label={t("sharing.declineName", { list })}
            disabled={busy}
            onClick={() => refusal.mutate(invitation.id)}
          >
            {t("sharing.decline")}
          </Button>
          <Button
            type="button"
            aria-label={t("sharing.acceptName", { list })}
            disabled={busy}
            onClick={() => (named ? accept() : setAskingName(true))}
          >
            {t("sharing.accept")}
          </Button>
        </ItemActions>
      </Item>
      {failure ? (
        <p role="alert" className="px-1 pt-1 text-sm text-destructive">
          {t(saveFailure(failure))}
        </p>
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

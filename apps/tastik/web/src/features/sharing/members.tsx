import {
  useCancelInvitation,
  useInvite,
  useLeaveList,
  usePendingInvitations,
  useRemoveCollaborator,
  useSession,
  useStopSharing,
} from "@tastik/client";
import { inviteSchema, type Invitation, type ListDetail, type Member } from "@tastik/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useForm, useStore } from "@tanstack/react-form";
import { useId, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { DisplayNameForm } from "../account/display-name.tsx";
import { saveFailure } from "../saving.ts";
import { Confirm } from "../../ui/confirm.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog.tsx";
import { XIcon } from "../../ui/icons.ts";
import { FieldError } from "@quintal/ui/shadcn/field";
import { fieldErrors, hasError } from "../../ui/form.ts";
import { Button, IconButton } from "@quintal/ui/web";
import { TextField } from "@quintal/ui/web";

export function Members({
  list,
  open,
  onOpenChange,
}: {
  list: ListDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  const owner = list.role === "owner";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto" closeLabel={t("app.close")}>
        <DialogHeader>
          <DialogTitle>{t("sharing.title")}</DialogTitle>
          <DialogDescription>{list.name}</DialogDescription>
        </DialogHeader>
        {owner ? <InviteForm listId={list.id} /> : null}
        <ul className="grid">
          {list.members.map((member) => (
            <MemberRow key={member.id} list={list} member={member} />
          ))}
          {owner ? <PendingInvitations listId={list.id} /> : null}
        </ul>
        <DialogFooter className="empty:hidden">
          {owner ? <StopSharing list={list} /> : <LeaveList list={list} />}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InviteForm({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const account = useSession().data?.account;
  const invitation = useInvite();
  const [invited, setInvited] = useState<string>();
  const errorId = useId();
  const form = useForm({
    defaultValues: { email: "" },
    validators: { onSubmit: ({ value }) => fieldErrors(inviteSchema.safeParse(value)) },
    onSubmit: ({ value, formApi }) => {
      const parsed = inviteSchema.safeParse(value);
      if (!parsed.success) return;
      invitation.mutate(
        { listId, invite: parsed.data },
        {
          onSuccess: (sent) => {
            formApi.reset();
            setInvited(sent.email);
          },
        },
      );
    },
  });
  const refused = useStore(form.store, (state) => hasError(state.fieldMeta.email));

  if (account && !account.emailVerified) {
    return <p className="text-sm text-muted-foreground">{t("sharing.verifyFirst")}</p>;
  }
  if (account?.name === "") {
    return <DisplayNameForm submit={t("sharing.nameContinue")} onSaved={() => undefined} />;
  }

  const problem = refused
    ? t("sharing.error.invalid_input")
    : invitation.isError
      ? t(saveFailure(invitation.error))
      : undefined;
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setInvited(undefined);
        void form.handleSubmit();
      }}
      aria-label={t("sharing.invite")}
      className="grid gap-2"
    >
      <form.Field name="email">
        {(email) => (
          <TextField
            label={t("sharing.email")}
            type="email"
            autoComplete="off"
            value={email.state.value}
            onChange={(value) => {
              email.handleChange(value);
              setInvited(undefined);
              invitation.reset();
            }}
            description={t("sharing.inviteDetail")}
            invalid={problem !== undefined}
            errorId={problem === undefined ? undefined : errorId}
          />
        )}
      </form.Field>
      {problem === undefined ? null : <FieldError id={errorId}>{problem}</FieldError>}
      <p role="status" className="sr-only">
        {invited ? t("sharing.invited", { email: invited }) : ""}
      </p>
      <Button type="submit" className="w-fit" loading={invitation.isPending}>
        {t("sharing.invite")}
      </Button>
    </form>
  );
}

function MemberRow({ list, member }: { list: ListDetail; member: Member }) {
  const { t } = useLanguage();
  const me = useSession().data?.account.id;
  const removal = useRemoveCollaborator();
  const [removing, setRemoving] = useState(false);
  const shown = member.name || member.email;
  const removable = list.role === "owner" && member.role === "editor";

  return (
    <li className="grid gap-1 border-b py-2 last:border-b-0">
      <div className="flex items-center gap-2">
        <div className="grid min-w-0 flex-1">
          <span className="truncate">
            {member.id === me ? t("sharing.you", { name: shown }) : shown}
          </span>
          {member.name ? (
            <span className="truncate text-sm text-muted-foreground">{member.email}</span>
          ) : null}
          <span className="truncate text-sm text-muted-foreground">
            {t(member.role === "owner" ? "sharing.owner" : "sharing.editor")}
          </span>
        </div>
        {removable ? (
          <IconButton
            label={t("sharing.remove", { name: shown })}
            onClick={() => setRemoving(true)}
          >
            <XIcon />
          </IconButton>
        ) : null}
      </div>
      {removal.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(saveFailure(removal.error))}
        </p>
      ) : null}
      {removable ? (
        <Confirm
          open={removing}
          onOpenChange={setRemoving}
          title={t("sharing.removeTitle", { name: shown, list: list.name })}
          description={t("sharing.removeDetail")}
          confirm={t("sharing.removeConfirm")}
          cancel={t("list.cancel")}
          onConfirm={() =>
            removal.mutateAsync({ listId: list.id, accountId: member.id }).catch(() => undefined)
          }
        />
      ) : null}
    </li>
  );
}

function PendingInvitations({ listId }: { listId: string }) {
  const invitations = usePendingInvitations(listId);
  return invitations.data?.map((invitation) => (
    <PendingRow key={invitation.id} listId={listId} invitation={invitation} />
  ));
}

function PendingRow({ listId, invitation }: { listId: string; invitation: Invitation }) {
  const { t } = useLanguage();
  const cancellation = useCancelInvitation();

  return (
    <li className="grid gap-1 border-b py-2 last:border-b-0">
      <div className="flex items-center gap-2">
        <div className="grid min-w-0 flex-1">
          <span className="truncate">{invitation.email}</span>
          <span className="text-sm text-muted-foreground">{t("sharing.pending")}</span>
        </div>
        <IconButton
          label={t("sharing.cancelInvitation", { email: invitation.email })}
          loading={cancellation.isPending}
          onClick={() => cancellation.mutate({ listId, invitationId: invitation.id })}
        >
          <XIcon />
        </IconButton>
      </div>
      {cancellation.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(saveFailure(cancellation.error))}
        </p>
      ) : null}
    </li>
  );
}

function StopSharing({ list }: { list: ListDetail }) {
  const { t } = useLanguage();
  const stop = useStopSharing();
  if (!list.shared) return null;
  return (
    <>
      <Confirm
        trigger={t("sharing.stop")}
        title={t("sharing.stopTitle", { list: list.name })}
        description={t("sharing.stopDetail")}
        confirm={t("sharing.stop")}
        cancel={t("list.cancel")}
        onConfirm={() => stop.mutateAsync(list.id).catch(() => undefined)}
      />
      {stop.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(saveFailure(stop.error))}
        </p>
      ) : null}
    </>
  );
}

export function LeaveList({
  list,
  open,
  onOpenChange,
}: {
  list: { id: string; name: string };
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const leaving = useLeaveList();
  return (
    <>
      <Confirm
        trigger={open === undefined ? t("sharing.leave") : undefined}
        open={open}
        onOpenChange={onOpenChange}
        title={t("sharing.leaveTitle", { list: list.name })}
        description={t("sharing.leaveDetail")}
        confirm={t("sharing.leave")}
        cancel={t("list.cancel")}
        onConfirm={async () => {
          const left = await leaving.mutateAsync(list.id).then(
            () => true,
            () => false,
          );
          if (left) await navigate({ to: "/" });
        }}
      />
      {leaving.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(saveFailure(leaving.error))}
        </p>
      ) : null}
    </>
  );
}

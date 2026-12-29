import {
  useComputers,
  useRemoveComputer,
  useSignOut,
  useSignOutOtherDevices,
} from "@porcelain/client/account";
import type { Computer } from "@porcelain/contracts";
import { Skeleton } from "@quintal/ui/shadcn/skeleton";
import { getRouteApi, Link, useRouter } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { accountLinkCommand } from "@/features/pairing/link-command.ts";
import { useLanguage } from "@/language.tsx";
import { Button, IconButton } from "@/ui/button.tsx";
import { CommandLine } from "@/ui/copy-button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui/dialog.tsx";
import { TrashIcon } from "@/ui/icons.ts";
import { StatusDot } from "@/ui/status-dot.tsx";
import { Frame } from "./frame.tsx";
import { Problem } from "./problem.tsx";

const route = getRouteApi("/signedIn");

export function ComputersPage() {
  const { t } = useLanguage();
  const { data: computers, error } = useComputers();
  return (
    <Frame title={t("account.computers")}>
      {error ? <Problem error={error} /> : null}
      {computers ? <Computers computers={computers} /> : null}
      {computers || error ? null : <Skeleton aria-busy="true" className="h-14 rounded-xl" />}
      <Account />
    </Frame>
  );
}

function Computers({ computers }: { computers: readonly Computer[] }) {
  const { t } = useLanguage();
  const none = computers.length === 0;
  return (
    <>
      {none ? null : (
        <ul className="divide-y rounded-xl border bg-raised shadow-pane">
          {computers.map((computer) => (
            <Row key={computer.id} computer={computer} />
          ))}
        </ul>
      )}
      <section className="flex flex-col gap-2">
        {none ? <h2 className="text-xl font-semibold">{t("account.computers.empty")}</h2> : null}
        <p className="text-pretty text-muted-foreground">
          {t(none ? "account.computers.how" : "account.link.lead")}
        </p>
        <CommandLine text={accountLinkCommand} copy={t("send.copy")} copied={t("send.copied")} />
        <p className="text-pretty text-muted-foreground">{t("pair.run.where")}</p>
      </section>
    </>
  );
}

function Row({ computer: { id, name, online } }: { computer: Computer }) {
  const { t } = useLanguage();
  const [removing, setRemoving] = useState(false);
  const remove = useRemoveComputer();
  return (
    <li className="flex items-center gap-3 py-2.5 pr-2.5 pl-4">
      <div className="min-w-0 flex-1">
        <h2 className="font-sans text-base font-medium wrap-anywhere">{name}</h2>
        <p className="flex items-center gap-2 text-muted-foreground">
          <StatusDot tone={online ? "good" : "quiet"} />
          {t(online ? "account.online" : "account.offline")}
        </p>
      </div>
      <Button
        variant={online ? "default" : "outline"}
        aria-label={t("account.openNamed", { name })}
        render={<Link to="/open/$computerId" params={{ computerId: id }} />}
      >
        {t("account.open")}
      </Button>
      <IconButton label={t("account.removeNamed", { name })} onClick={() => setRemoving(true)}>
        <TrashIcon />
      </IconButton>
      <Ask
        open={removing}
        onOpenChange={setRemoving}
        title={t("account.remove.title", { name })}
        body={t("account.remove.body")}
        error={remove.error}
      >
        <Button
          variant="destructive"
          loading={remove.isPending}
          onClick={() => remove.mutate(id, { onSuccess: () => setRemoving(false) })}
        >
          {t("account.remove")}
        </Button>
      </Ask>
    </li>
  );
}

function Account() {
  const { t } = useLanguage();
  const { email } = route.useRouteContext();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const signOut = useSignOut();
  const signOutOthers = useSignOutOtherDevices();
  return (
    <section className="flex flex-col gap-3 border-t pt-5">
      <p className="wrap-anywhere text-muted-foreground">{t("account.signedInAs", { email })}</p>
      {signOut.error ? <Problem error={signOut.error} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          loading={signOut.isPending}
          onClick={() =>
            signOut.mutate(undefined, {
              onSuccess: () => void router.navigate({ to: "/sign-in", replace: true }),
            })
          }
        >
          {t("account.signOut")}
        </Button>
        <Button variant="ghost" onClick={() => setAsking(true)}>
          {t("devices.signOutOthers")}
        </Button>
      </div>
      <Ask
        open={asking}
        onOpenChange={setAsking}
        title={t("devices.signOutOthersConfirm")}
        body={t("account.signOutOthers.body")}
        error={signOutOthers.error}
      >
        <Button
          variant="default"
          loading={signOutOthers.isPending}
          onClick={() => signOutOthers.mutate(undefined, { onSuccess: () => setAsking(false) })}
        >
          {t("devices.signOut")}
        </Button>
      </Ask>
    </section>
  );
}

function Ask({
  title,
  body,
  error,
  children,
  ...dialog
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  error: unknown;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <Dialog {...dialog}>
      <DialogContent closeLabel={t("app.close")}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{body}</DialogDescription>
        </DialogHeader>
        {error ? <Problem error={error} /> : null}
        <DialogFooter>{children}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

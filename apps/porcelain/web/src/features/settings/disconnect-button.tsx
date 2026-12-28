import { useDisconnect } from "@porcelain/client";
import { useState } from "react";
import { forgetToken, usesCookie } from "@/connection.ts";
import { desktop } from "@/desktop.ts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui/dialog.tsx";
import { UnplugIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";

export function DisconnectButton() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const disconnect = useDisconnect();
  const leave = () => {
    if (usesCookie) return disconnect.mutate();
    if (desktop) return void desktop.disconnect().then(() => window.location.assign("/"));
    forgetToken();
    window.location.reload();
  };
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UnplugIcon aria-hidden="true" />
        {t(desktop ? "device.disconnect" : "disconnect.open")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={t("app.close")}>
          <DialogHeader>
            <DialogTitle>{t(desktop ? "device.disconnect.title" : "disconnect.title")}</DialogTitle>
            <DialogDescription>
              {t(desktop ? "device.disconnect.body" : "disconnect.body")}
            </DialogDescription>
          </DialogHeader>
          {disconnect.isError ? (
            <Notice>
              <Failure error={disconnect.error} />
            </Notice>
          ) : null}
          <DialogFooter>
            <Button variant="default" loading={disconnect.isPending} onClick={leave}>
              {t("disconnect.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

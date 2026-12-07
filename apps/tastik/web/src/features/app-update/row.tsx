import {
  appUpdateStateSchema,
  type AppUpdateState,
  type DesktopAppUpdates,
} from "@tastik/contracts/desktop";
import { Button } from "@quintal/ui/shadcn/button";
import { useRouteContext } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { DownloadIcon, LoaderCircleIcon } from "../../ui/icons.ts";
import { SettingsGroup, SettingsRow } from "../../ui/settings.tsx";

/**
 * Follows the desktop app's updater. Opening it checks for a newer Tastik unless a check,
 * download or restart is already under way.
 */
function useAppUpdate(updates: DesktopAppUpdates) {
  const [state, setState] = useState<AppUpdateState>({ status: "idle" });
  useEffect(() => {
    let open = true;
    const receive = (value: unknown) => {
      const parsed = appUpdateStateSchema.safeParse(value);
      if (open && parsed.success) setState(parsed.data);
      return parsed.data;
    };
    const stop = updates.onState(receive);
    void updates.read().then((value) => {
      const status = receive(value)?.status;
      if (open && (status === "idle" || status === "current")) void updates.check();
    });
    return () => {
      open = false;
      stop();
    };
  }, [updates]);
  return state;
}

/** The version that is running and its update, shown only inside the desktop app. */
export function AppUpdateSettings() {
  const updates = useRouteContext({ from: "__root__", select: (context) => context.appUpdates });
  return updates === undefined ? null : (
    <SettingsGroup>
      <AppUpdateRow updates={updates} />
    </SettingsGroup>
  );
}

function AppUpdateRow({ updates }: { updates: DesktopAppUpdates }) {
  const { t } = useLanguage();
  const state = useAppUpdate(updates);
  const retry = (
    <Button variant="outline" type="button" onClick={() => void updates.check()}>
      {t("app.retry")}
    </Button>
  );
  let description: string;
  let action: ReactNode;
  switch (state.status) {
    case "unavailable":
      description = t("appUpdate.unavailable");
      break;
    case "idle":
    case "checking":
      description = t("appUpdate.checking");
      break;
    case "current":
      description = t("appUpdate.current");
      break;
    case "available":
      description = t("appUpdate.available", { version: state.version });
      action = (
        <Button type="button" onClick={() => void updates.install()}>
          {t("appUpdate.install")}
        </Button>
      );
      break;
    case "downloading":
      description = t("appUpdate.downloading", { version: state.version });
      break;
    case "restarting":
      description = t("appUpdate.restarting");
      break;
    case "failed":
      description = t(
        state.step === "check" ? "appUpdate.checkFailed" : "appUpdate.downloadFailed",
      );
      action = retry;
      break;
  }
  const busy = ["idle", "checking", "downloading", "restarting"].includes(state.status);
  return (
    <SettingsRow
      icon={busy ? <LoaderCircleIcon className="animate-spin" /> : <DownloadIcon />}
      title={t("appUpdate.title", { version: updates.running })}
      description={
        <span role="status" aria-live="polite">
          {description}
        </span>
      }
      action={action}
    />
  );
}

import { Button } from "@quintal/ui/shadcn/button";
import { useRouteContext } from "@tanstack/react-router";
import { useSyncExternalStore, type ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { DownloadIcon, LoaderCircleIcon } from "../../ui/icons.ts";
import { SettingsGroup, SettingsRow } from "../../ui/settings.tsx";
import type { AppUpdateStore } from "./store.ts";

export function AppUpdateSettings() {
  const updates = useRouteContext({ from: "__root__", select: (context) => context.appUpdates });
  return updates === undefined ? null : (
    <SettingsGroup>
      <AppUpdateRow updates={updates} />
    </SettingsGroup>
  );
}

const failures = {
  check: "appUpdate.checkFailed",
  download: "appUpdate.downloadFailed",
  install: "appUpdate.installFailed",
} as const;

function AppUpdateRow({ updates }: { updates: AppUpdateStore }) {
  const { t } = useLanguage();
  const state = useSyncExternalStore(updates.subscribe, updates.state);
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
      description = t(failures[state.step]);
      action = (
        <Button
          variant="outline"
          type="button"
          onClick={() => void (state.step === "install" ? updates.install() : updates.check())}
        >
          {t("app.retry")}
        </Button>
      );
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

import { IconButton } from "@quintal/ui/web";
import { useRouteContext } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";
import { useLanguage } from "../../language.tsx";
import { DownloadIcon } from "../../ui/icons.ts";
import type { AppUpdateStore } from "./store.ts";

export function AppUpdateButton() {
  const updates = useRouteContext({ from: "__root__", select: (context) => context.appUpdates });
  return updates === undefined ? null : <RestartToUpdate updates={updates} />;
}

function RestartToUpdate({ updates }: { updates: AppUpdateStore }) {
  const { t } = useLanguage();
  const state = useSyncExternalStore(updates.subscribe, updates.state);
  if (state.status !== "ready" && state.status !== "restarting") return null;
  const label =
    state.status === "ready"
      ? t("appUpdate.restartTo", { version: state.version })
      : t("appUpdate.restarting");
  return (
    <IconButton
      label={label}
      variant="default"
      className="size-12 shrink-0 rounded-sm"
      loading={state.status === "restarting"}
      onClick={() => void updates.install()}
    >
      <DownloadIcon />
    </IconButton>
  );
}

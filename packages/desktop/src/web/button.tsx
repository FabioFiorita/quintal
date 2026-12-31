import { useAppLanguage } from "@quintal/i18n/language";
import { IconButton } from "@quintal/ui/web";
import { DownloadIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import type { DesktopWords } from "../locales/index.ts";
import type { AppUpdateStore } from "./store.ts";

export function AppUpdateButton({ updates }: { updates: AppUpdateStore }) {
  const { t } = useAppLanguage<DesktopWords>();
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

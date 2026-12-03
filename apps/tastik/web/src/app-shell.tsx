import { Outlet } from "@tanstack/react-router";
import { useLanguage } from "./language.tsx";
import { AppHeader } from "./ui/app-header.tsx";

export function AppShell() {
  const { t } = useLanguage();
  return (
    <>
      <AppHeader homeLabel={t("app.home")} />
      <Outlet />
    </>
  );
}

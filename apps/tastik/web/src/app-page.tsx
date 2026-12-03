import type { ComponentProps } from "react";
import { SignOut } from "./features/sign-in/sign-out.tsx";
import { useLanguage } from "./language.tsx";
import { AppHeader } from "./ui/app-header.tsx";
import { Page } from "./ui/page.tsx";

export function AppPage(props: Omit<ComponentProps<typeof Page>, "header">) {
  const { t } = useLanguage();
  return <Page header={<AppHeader homeLabel={t("app.home")} account={<SignOut />} />} {...props} />;
}

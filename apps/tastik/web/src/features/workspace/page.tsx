import { useIsOffline } from "@tastik/client";
import type { ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { ReadOnlyNote } from "../paywall/read-only-note.tsx";
import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";
import { SidebarTrigger } from "@quintal/ui/shadcn/sidebar";

export function WorkspacePage({
  title,
  detail,
  actions,
  aside,
  children,
}: {
  title: ReactNode;
  detail?: ReactNode;
  actions?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const offline = useIsOffline();
  return (
    <div className="flex min-h-svh w-full">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4">
          <SidebarTrigger
            className="-ml-1.5 text-muted-foreground"
            aria-label={t("app.toggleLists")}
            title={t("app.toggleLists")}
          />
          <div className="flex min-w-0 flex-1 items-baseline gap-3">
            {typeof title === "string" ? (
              <h1 className="truncate font-heading text-lg font-semibold">{title}</h1>
            ) : (
              title
            )}
            {detail === undefined ? null : (
              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{detail}</span>
            )}
          </div>
          {actions === undefined ? null : (
            <div className="-mr-1.5 flex shrink-0 items-center gap-0.5">{actions}</div>
          )}
        </header>
        {offline ? (
          <Alert role="status" className="mx-4 mt-3 w-auto">
            <AlertDescription>{t("offline.note")}</AlertDescription>
          </Alert>
        ) : null}
        <ReadOnlyNote className="mx-4 mt-3 w-auto" />
        <div className="flex flex-1 animate-arrive flex-col">{children}</div>
      </div>
      {aside}
    </div>
  );
}

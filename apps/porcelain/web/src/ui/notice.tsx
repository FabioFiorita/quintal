import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "@quintal/ui/shadcn/empty";
import { cn } from "cn";
import type { ReactNode } from "react";
import { CircleAlertIcon } from "./icons.ts";

export function Notice({
  children,
  action,
  className,
}: {
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <Alert
      role="status"
      className={cn(
        "flex items-center gap-2 border-transparent bg-amber-soft py-1 pr-1 pl-3 text-amber-ink *:[svg]:translate-y-0",
        className,
      )}
    >
      <CircleAlertIcon aria-hidden="true" className="shrink-0" />
      <AlertDescription className="flex-1 py-1 text-pretty text-current">
        {children}
      </AlertDescription>
      {action}
    </Alert>
  );
}

export function Quiet({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Empty className="m-auto max-w-sm flex-none gap-3 px-6 py-12">
      <EmptyHeader>
        <EmptyTitle className="text-xl font-semibold">{title}</EmptyTitle>
      </EmptyHeader>
      {children ? <EmptyContent className="gap-3">{children}</EmptyContent> : null}
    </Empty>
  );
}

import { ChevronLeftIcon } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "./icon-button.tsx";

export function StepRow({ back, children }: { back?: ReactNode; children: ReactNode }) {
  return (
    <div className="-ms-2 flex h-10 items-center gap-2">
      <div className="flex size-10 shrink-0 items-center justify-center">{back}</div>
      <div className="flex-1">{children}</div>
    </div>
  );
}

export function BackButton({
  label,
  onClick,
  disabled,
  loading,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <IconButton
      label={label}
      size="icon-lg"
      disabled={disabled === true}
      loading={loading === true}
      onClick={onClick}
    >
      <ChevronLeftIcon aria-hidden="true" />
    </IconButton>
  );
}

export function StepHeading({ title, lead }: { title: string; lead?: string | undefined }) {
  return (
    <div className="grid gap-3">
      <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        {title}
      </h1>
      {lead ? (
        <p className="text-pretty wrap-anywhere text-muted-foreground sm:text-lg">{lead}</p>
      ) : null}
    </div>
  );
}

import { Button as ShadcnButton } from "@quintal/ui/shadcn/button";
import { cn } from "cn";
import { LoaderCircleIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

export function Button({
  loading: given,
  disabled,
  className,
  children,
  ...rest
}: Omit<ComponentProps<typeof ShadcnButton>, "children"> & {
  children?: ReactNode;
  loading?: boolean;
}) {
  const loading = given === true;
  return (
    <ShadcnButton
      {...rest}
      {...(loading ? { focusableWhenDisabled: true, "aria-busy": true, "data-loading": "" } : {})}
      disabled={disabled === true || loading}
      className={cn(
        "data-loading:relative data-pending:relative not-data-loading:not-data-pending:data-disabled:opacity-50",
        className,
      )}
    >
      <span
        data-slot="button-label"
        className="contents group-data-loading/button:text-transparent group-data-pending/button:text-transparent group-data-loading/button:[&_img]:opacity-0 group-data-loading/button:[&_svg]:opacity-0 group-data-pending/button:[&_img]:opacity-0 group-data-pending/button:[&_svg]:opacity-0"
      >
        {children}
      </span>
      <LoaderCircleIcon
        aria-hidden="true"
        data-slot="button-spinner"
        className="absolute inset-0 m-auto hidden animate-spin group-data-loading/button:block group-data-pending/button:block"
      />
    </ShadcnButton>
  );
}

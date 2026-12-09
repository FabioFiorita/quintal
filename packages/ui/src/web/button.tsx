import { Button as ShadcnButton } from "@quintal/ui/shadcn/button";
import { cn } from "cn";
import { LoaderCircleIcon } from "lucide-react";
import type { ComponentProps } from "react";

const hiddenWhilePending =
  "group-data-pending/button:text-transparent group-data-pending/button:[&_img]:opacity-0 group-data-pending/button:[&_svg]:opacity-0";
const hiddenWhileLoading = "text-transparent [&_img]:opacity-0 [&_svg]:opacity-0";

export function Button(props: ComponentProps<typeof ShadcnButton> & { loading?: boolean }) {
  const { loading: given, disabled, className, children, ...rest } = props;
  const loading = given === true;
  return (
    <ShadcnButton
      {...rest}
      disabled={disabled === true || loading}
      focusableWhenDisabled={loading || rest.focusableWhenDisabled}
      aria-busy={loading || undefined}
      className={cn("data-pending:relative", loading && "relative", className)}
    >
      <span
        data-slot="button-label"
        className={cn("contents", hiddenWhilePending, loading && hiddenWhileLoading)}
      >
        {children}
      </span>
      <LoaderCircleIcon
        aria-hidden="true"
        data-slot="button-spinner"
        className={cn(
          "absolute inset-0 m-auto animate-spin",
          loading ? "block" : "hidden group-data-pending/button:block",
        )}
      />
    </ShadcnButton>
  );
}

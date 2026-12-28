import { InputGroup, InputGroupAddon, InputGroupInput } from "@quintal/ui/shadcn/input-group";
import { TextField as SharedTextField } from "@quintal/ui/web";
import { cn } from "cn";
import type { ComponentProps } from "react";
import { SearchIcon } from "./icons.ts";

export const TextField = (props: ComponentProps<typeof SharedTextField>) => (
  <div className="[&_input]:bg-raised">
    <SharedTextField {...props} />
  </div>
);

export function SearchField({
  label,
  className,
  ...props
}: Omit<ComponentProps<typeof InputGroupInput>, "type" | "aria-label" | "placeholder"> & {
  label: string;
}) {
  return (
    <InputGroup className={cn("h-8 bg-raised", className)}>
      <InputGroupInput
        type="search"
        aria-label={label}
        placeholder={label}
        className="h-full text-sm text-ellipsis"
        {...props}
      />
      <InputGroupAddon>
        <SearchIcon aria-hidden="true" />
      </InputGroupAddon>
    </InputGroup>
  );
}

import { primaryAction, secondaryAction } from "@quintal/landing/web";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { cn } from "cn";

export const mainButton = cn(primaryAction, "max-sm:w-full");
export const quietButton = cn(secondaryAction, "border-edge bg-raised max-sm:w-full");
export const headerButton = cn(
  buttonVariants({ variant: "outline", size: "lg" }),
  "border-edge bg-raised max-sm:hidden",
);
export const smallButton = cn(buttonVariants({ size: "sm" }), "max-xl:w-full");

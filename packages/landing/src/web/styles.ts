import { buttonVariants } from "@quintal/ui/shadcn/button";

export const landing = {
  wrap: "mx-auto max-w-page px-[max(5vw,16px)]",
  section: "mx-auto max-w-page border-t border-border px-[max(5vw,16px)] py-16 xl:py-24",
  pair: "grid gap-10 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:items-center xl:gap-16",
  title:
    "text-[clamp(34px,10vw,44px)] leading-[1.02] font-title tracking-title sm:text-[clamp(44px,7vw,60px)] xl:text-[clamp(48px,4.6vw,60px)]",
  heading: "text-[clamp(30px,4.6vw,48px)] leading-[1.05] font-title tracking-heading",
  lead: "mt-4 max-w-lead text-lg text-muted-foreground",
  strong: "mt-5 text-xl font-semibold text-selected",
};

export const primaryAction = buttonVariants({
  size: "lg",
  className: "h-12 px-6 text-base font-semibold shadow-sm shadow-primary/20",
});

export const comingSoon = "w-fit rounded-full bg-primary/12 px-4 py-2 font-semibold text-selected";

export const secondaryAction = buttonVariants({
  variant: "outline",
  size: "lg",
  className: "h-12 px-5 text-base",
});

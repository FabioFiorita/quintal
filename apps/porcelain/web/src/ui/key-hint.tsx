import { Kbd } from "@quintal/ui/shadcn/kbd";

export const Key = ({ children }: { children: string }) => (
  <Kbd
    aria-hidden="true"
    className="hidden h-4.5 min-w-4.5 border border-current/30 bg-transparent text-current opacity-70 desk:inline-flex"
  >
    {children}
  </Kbd>
);

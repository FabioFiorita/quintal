import { Kbd, KbdGroup } from "@quintal/ui/shadcn/kbd";

export const Key = ({ children }: { children: string }) => (
  <kbd
    aria-hidden="true"
    className="hidden rounded-xs border border-current/30 px-1 font-sans text-xs leading-4 opacity-70 desk:inline"
  >
    {children}
  </kbd>
);

export function KeyHint({ keys, label }: { keys: readonly string[]; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <KbdGroup>
        {keys.map((key) => (
          <Kbd key={key} className="bg-pick">
            {key}
          </Kbd>
        ))}
      </KbdGroup>
      {label}
    </span>
  );
}

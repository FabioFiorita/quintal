export const Key = ({ children }: { children: string }) => (
  <kbd
    aria-hidden="true"
    className="hidden rounded-xs border border-current/30 px-1 font-sans text-xs leading-4 opacity-70 desk:inline"
  >
    {children}
  </kbd>
);

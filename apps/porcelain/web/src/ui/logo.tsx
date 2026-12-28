export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect x="0.5" y="0.5" width="31" height="31" rx="8" className="fill-raised stroke-edge" />
      <path
        d="M16 4v6h-4.5v6H20v5.5h-4V28"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="fill-none stroke-muted-foreground"
      />
      <path d="M16 24.5V28" strokeWidth="2.2" strokeLinecap="round" className="stroke-celadon" />
      <circle cx="16" cy="9.5" r="2.4" className="fill-muted-foreground" />
      <circle cx="16" cy="16" r="2.4" className="fill-muted-foreground" />
      <circle cx="16" cy="21.5" r="2.4" className="fill-muted-foreground" />
    </svg>
  );
}

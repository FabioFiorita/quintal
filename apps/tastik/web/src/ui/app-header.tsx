import { Link } from "@tanstack/react-router";

export function AppHeader({ homeLabel }: { homeLabel: string }) {
  return (
    <header className="mx-auto flex min-h-18 w-full max-w-lead items-center justify-between gap-2 px-[max(5vw,16px)]">
      <Link
        to="/"
        className="inline-flex items-center gap-2.5 text-[20px] font-bold tracking-[-0.01em]"
        aria-label={homeLabel}
      >
        <img
          className="size-8 rounded-lg ring-1 ring-hairline"
          src={`${import.meta.env.BASE_URL}favicon.svg`}
          alt=""
          width="32"
          height="32"
        />
        Tastik
      </Link>
    </header>
  );
}

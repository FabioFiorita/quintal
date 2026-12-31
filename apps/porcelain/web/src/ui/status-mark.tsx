import { cn } from "cn";

const colors = {
  right: "text-celadon",
  alert: "text-amber",
  unchecked: "text-edge",
};

type Mark = keyof typeof colors;

export function StatusMark({ mark, className }: { mark: Mark; className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={cn("size-4 shrink-0 rounded-full", colors[mark], className)}
    >
      {mark === "unchecked" ? (
        <>
          <circle cx="10" cy="10" r="10" className="fill-paper" />
          <circle cx="10" cy="10" r="8.6" strokeWidth="2.2" className="fill-none stroke-current" />
        </>
      ) : (
        <circle cx="10" cy="10" r="10" className="fill-current" />
      )}
      {mark === "right" ? (
        <path
          d="M5.8 10.4 8.7 13.2 14.3 7.2"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="fill-none stroke-paper"
        />
      ) : null}
      {mark === "alert" ? (
        <path
          d="M10 5.2v5.6M10 14.3v.2"
          strokeWidth="2.3"
          strokeLinecap="round"
          className="stroke-paper"
        />
      ) : null}
    </svg>
  );
}

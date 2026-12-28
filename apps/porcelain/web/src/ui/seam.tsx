import type { ClaimStatus } from "@porcelain/contracts/rules";
import { cn } from "cn";
import { StatusMark } from "./status-mark.tsx";

const straight = "M13 0V60";
const aside = "M13 0V8Q13 11 16 11H24Q27 11 27 14V45Q27 48 24 48H16Q13 48 13 51V60";
const straightFrom = "M13 20V60";
const asideFrom = "M27 22V45Q27 48 24 48H16Q13 48 13 51V60";
const straightTo = "M13 0V20";
const asideTo = "M13 0V8Q13 11 16 11H24Q27 11 27 14V22";

export function Seam({ mark, first, last }: { mark: ClaimStatus; first: boolean; last: boolean }) {
  const steps = mark === "doubt" || mark === "stale";
  const color = mark === "proven" ? "stroke-celadon/55" : "stroke-groove";
  return (
    <span aria-hidden="true" className="relative w-10 shrink-0 self-stretch">
      <svg viewBox="0 0 40 60" className="absolute top-0 left-0 h-15 w-10">
        <path
          d={pathFor(steps, first, last)}
          strokeWidth="4"
          className={cn("fill-none transition-colors duration-500", color)}
        />
      </svg>
      {last ? null : (
        <span
          className={cn(
            "absolute top-15 bottom-0 left-[11px] w-1 transition-colors duration-500",
            mark === "proven" ? "bg-celadon/55" : "bg-groove",
          )}
        />
      )}
      <StatusMark
        mark={mark}
        className={cn("absolute top-3 size-5", steps ? "left-[17px]" : "left-[3px]")}
      />
    </span>
  );
}

function pathFor(steps: boolean, first: boolean, last: boolean) {
  if (first && last) return "";
  if (first) return steps ? asideFrom : straightFrom;
  if (last) return steps ? asideTo : straightTo;
  return steps ? aside : straight;
}

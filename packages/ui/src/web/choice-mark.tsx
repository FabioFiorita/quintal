import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import { glyphMarks } from "../ui/glyph-marks.tsx";

function ChoiceMark({ glyph: Glyph, picked }: { glyph: LucideIcon; picked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full",
        picked ? "bg-selected/15 text-selected" : "bg-muted text-muted-foreground",
      )}
    >
      <Glyph className="size-5" />
    </span>
  );
}

export const choiceMarks = glyphMarks(ChoiceMark);

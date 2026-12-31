import { howItGoes, type PorcelainOnboarding } from "@porcelain/client";
import type { RevealProps } from "@quintal/onboarding/web";
import { useBeats } from "@quintal/ui/web";
import { cn } from "cn";
import { useLanguage } from "@/language.tsx";
import { GlyphMark } from "@/ui/glyph-mark.tsx";

export function HowItGoes({ answers }: RevealProps<PorcelainOnboarding>) {
  const { t } = useLanguage();
  const steps = howItGoes(t, answers);
  const shown = useBeats(steps.length, 450);
  return (
    <ol>
      {steps.map(({ glyph, title, body }, index) => (
        <li
          key={glyph}
          className={cn(
            "group flex gap-4 transition-[opacity,translate] duration-300 ease-out",
            index >= shown && "translate-y-1 opacity-0",
          )}
        >
          <div className="flex flex-col items-center">
            <GlyphMark glyph={glyph} picked />
            <span aria-hidden="true" className="w-0.5 flex-1 bg-groove group-last:hidden" />
          </div>
          <div className="min-w-0 flex-1 pt-1.5 pb-6 group-last:pb-0">
            <h2 className="font-medium">{title}</h2>
            <p className="text-pretty text-muted-foreground">{body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

import { themes, type Theme } from "@porcelain/contracts";
import type { TranslationKey } from "@porcelain/i18n";
import { RadioGroup, RadioGroupItem } from "@quintal/ui/shadcn/radio-group";
import { chooseAppearance, useAppearance } from "@/appearance.ts";
import { useLanguage } from "@/language.tsx";

const themeNames: Record<Theme, TranslationKey> = {
  system: "theme.system",
  light: "theme.light",
  dark: "theme.dark",
};

const previews: Record<Theme, readonly string[]> = {
  system: ["light", "dark"],
  light: ["light"],
  dark: ["dark"],
};

export function ThemeCards() {
  const { t } = useLanguage();
  const { appearance } = useAppearance();
  return (
    <RadioGroup
      aria-label={t("theme.choose")}
      value={appearance}
      onValueChange={(next) => {
        const chosen = themes.find((one) => one === next);
        if (chosen) chooseAppearance(chosen);
      }}
      className="grid w-full grid-cols-3 gap-3"
    >
      {themes.map((theme) => (
        <label
          key={theme}
          className="group flex cursor-pointer flex-col gap-2 rounded-xl text-sm font-medium"
        >
          <span className="flex h-22 overflow-hidden rounded-xl border bg-paper transition-shadow group-has-data-checked:border-transparent group-has-data-checked:shadow-lift group-hover:border-edge">
            {previews[theme].map((look) => (
              <Preview key={look} look={look} />
            ))}
          </span>
          <span className="flex items-center gap-2 px-0.5">
            <RadioGroupItem value={theme} />
            {t(themeNames[theme])}
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}

const Preview = ({ look }: { look: string }) => (
  <span aria-hidden="true" className={`${look} flex flex-1 bg-background p-2 pb-0`}>
    <span className="flex flex-1 flex-col gap-1.5 overflow-hidden rounded-t-md border border-b-0 bg-paper p-2">
      <span className="h-1.5 w-2/3 rounded-full bg-foreground/80" />
      <span className="flex items-center gap-1 rounded-sm bg-raised p-1 shadow-key">
        <span className="size-2 shrink-0 rounded-full bg-celadon" />
        <span className="h-1 flex-1 rounded-full bg-groove" />
      </span>
      <span className="flex items-center gap-1 px-1">
        <span className="size-2 shrink-0 rounded-full bg-amber" />
        <span className="h-1 flex-1 rounded-full bg-groove" />
      </span>
      <span className="h-1 w-1/2 rounded-full bg-groove" />
    </span>
  </span>
);

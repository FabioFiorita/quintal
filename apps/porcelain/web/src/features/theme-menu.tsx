import { themes, type Theme } from "@porcelain/contracts";
import type { TranslationKey } from "@porcelain/i18n";
import { chooseAppearance, useAppearance } from "@/appearance.ts";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { MonitorIcon, MoonIcon, SunIcon } from "@/ui/icons.ts";
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "@/ui/menu.tsx";

export const themeNames: Record<Theme, TranslationKey> = {
  system: "theme.system",
  light: "theme.light",
  dark: "theme.dark",
};

const icons = { system: MonitorIcon, light: SunIcon, dark: MoonIcon };

export function ThemeMenu() {
  const { t } = useLanguage();
  const { appearance, dark } = useAppearance();
  return (
    <Menu>
      <MenuTrigger render={<IconButton label={t("theme.choose")} />}>
        {dark ? <MoonIcon /> : <SunIcon />}
      </MenuTrigger>
      <MenuContent align="end">
        <MenuRadioGroup
          value={appearance}
          onValueChange={(next) => {
            const chosen = themes.find((one) => one === next);
            if (chosen) chooseAppearance(chosen);
          }}
        >
          {themes.map((one) => {
            const Icon = icons[one];
            return (
              <MenuRadioItem key={one} value={one}>
                <Icon aria-hidden="true" />
                {t(themeNames[one])}
              </MenuRadioItem>
            );
          })}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

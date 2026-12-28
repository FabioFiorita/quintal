import { Link } from "@tanstack/react-router";
import { ThemeMenu } from "@/features/theme-menu.tsx";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { XIcon } from "@/ui/icons.ts";
import { Logo } from "@/ui/logo.tsx";
import { useIntroduced } from "./introduced.ts";

export function SampleBar() {
  const { t } = useLanguage();
  const [, setIntroduced] = useIntroduced();
  return (
    <header className="flex h-13 shrink-0 items-center gap-2 px-3 wide:pr-2 wide:pl-4 titlebar-inset:pl-21">
      <Logo className="size-6 shrink-0" />
      <span className="flex-1 font-heading text-base font-semibold">Porcelain</span>
      <ThemeMenu />
      <IconButton
        label={t("guide.leave")}
        render={<Link to="/" />}
        onClick={() => setIntroduced("yes")}
      >
        <XIcon />
      </IconButton>
    </header>
  );
}

import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";

export function ComputersLink({ door, variant }: { door: string; variant?: "default" }) {
  const { t } = useLanguage();
  return (
    <Button
      variant={variant}
      render={<a href={new URL("/computers", door).href}>{t("account.computers")}</a>}
    />
  );
}

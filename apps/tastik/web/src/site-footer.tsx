import { footerLinks } from "@quintal/landing/contracts/site";
import { siteOrigin, sitePath } from "@tastik/i18n/site";
import { useLanguage } from "./language.tsx";

export function SiteFooter() {
  const { t, locale } = useLanguage();
  return (
    <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border pt-5 pb-8 text-sm text-muted-foreground">
      <span>{t("footer.publisher")}</span>
      <nav className="flex flex-wrap gap-x-5">
        {footerLinks(locale, sitePath(locale, "assistants")).map(({ label, path }) => (
          <a
            key={path}
            className="inline-flex min-h-11 items-center hover:text-foreground"
            href={new URL(path, siteOrigin).href}
            target="_blank"
            rel="noreferrer"
          >
            {t(label)}
          </a>
        ))}
      </nav>
    </footer>
  );
}

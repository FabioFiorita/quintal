import { useTastikClient } from "@tastik/client";
import { assistantsGuide, siteOrigin } from "@tastik/i18n/site";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { SettingsSection } from "../../ui/settings.tsx";
import { Button } from "@quintal/ui/shadcn/button";

export function ConnectAssistant() {
  const { t } = useLanguage();
  const address = useTastikClient().mcpUrl;
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard
      .writeText(address)
      .then(() => setCopied(true))
      .catch(() => undefined);
  };

  return (
    <SettingsSection title={t("assistants.connect")}>
      <div className="grid gap-3 px-4 py-3.5">
        <p className="text-sm text-muted-foreground">{t("assistants.connectDetail")}</p>
        <div className="flex flex-wrap items-center gap-2">
          <code className="min-w-0 flex-1 basis-56 rounded-md bg-muted px-3 py-2 font-mono text-sm break-all select-all">
            {address}
          </code>
          <Button variant="outline" type="button" onClick={copy}>
            <span className="grid">
              <span
                aria-hidden={copied}
                className={`col-start-1 row-start-1 ${copied ? "invisible" : ""}`}
              >
                {t("assistants.copy")}
              </span>
              <span
                aria-hidden={!copied}
                className={`col-start-1 row-start-1 ${copied ? "" : "invisible"}`}
              >
                {t("assistants.copied")}
              </span>
            </span>
          </Button>
        </div>
        <a
          href={new URL(assistantsGuide.path, siteOrigin).href}
          target="_blank"
          rel="noreferrer"
          className="w-fit text-sm underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
        >
          {t(assistantsGuide.label)} <span aria-hidden="true">↗</span>
        </a>
      </div>
    </SettingsSection>
  );
}

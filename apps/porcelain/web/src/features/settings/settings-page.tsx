import { agentSteps } from "@porcelain/client";
import { languageChoices, ownLanguageNames } from "@porcelain/i18n";
import { desktop } from "@/desktop.ts";
import { SidebarButton } from "@/features/sidebar/sidebar-button.tsx";
import { ThisComputer } from "@/features/this-computer/this-computer.tsx";
import { useLanguage, useLanguageChoice } from "@/language.tsx";
import { Segments } from "@/ui/segments.tsx";
import { Account } from "./account.tsx";
import { Computers } from "./computers.tsx";
import { OldReviews } from "./old-reviews.tsx";
import { Section } from "./section.tsx";
import { ThemeCards } from "./theme-cards.tsx";

export function SettingsPage() {
  const { t } = useLanguage();
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-13 shrink-0 items-center gap-2 pr-3 pl-4 undocked:pl-3 titlebar-inset:undocked:pl-21">
        <SidebarButton />
        <h1 className="text-base font-semibold">{t("settings.title")}</h1>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t">
        <div className="mx-auto max-w-215 divide-y px-4 wide:px-8">
          <OldReviews />
          <Look />
          {desktop ? <ThisComputer desktop={desktop} /> : null}
          <Computers />
          <AgentSteps />
          <Account />
        </div>
      </main>
    </div>
  );
}

function AgentSteps() {
  const { t } = useLanguage();
  return (
    <Section title="settings.agent" body="settings.agent.body">
      <ol className="divide-y rounded-xl border bg-raised">
        {agentSteps.map((step, index) => (
          <li key={step} className="flex gap-3 px-4 py-3">
            <span aria-hidden="true" className="w-4 text-muted-foreground tabular-nums">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{t(`settings.agent.${step}`)}</span>
              <span className="block text-pretty text-muted-foreground">
                {t(`settings.agent.${step}.body`)}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function Look() {
  const { t } = useLanguage();
  const { language, chooseLanguage } = useLanguageChoice();
  const names = {
    system: t("theme.system"),
    ...ownLanguageNames,
  };
  return (
    <Section title="settings.look" body="settings.look.body">
      <ThemeCards />
      <h3 className="mt-3 font-sans text-sm font-semibold">{t("settings.language")}</h3>
      <Segments
        label={t("settings.language")}
        value={language}
        onChange={chooseLanguage}
        options={languageChoices.map((value) => ({ value, label: names[value] }))}
        className="max-w-full self-start"
      />
    </Section>
  );
}

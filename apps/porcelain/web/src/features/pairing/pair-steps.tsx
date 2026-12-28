import type { ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import { CommandLine } from "@/ui/copy-button.tsx";
import { linkCommand } from "./link-command.ts";

export function PairSteps({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  return (
    <ol className="flex flex-col gap-6">
      <Step number="1">
        <h2 className="font-sans text-sm font-medium">{t("pair.run")}</h2>
        <CommandLine text={linkCommand} copy={t("send.copy")} copied={t("send.copied")} />
        <p className="text-muted-foreground">{t("pair.run.where")}</p>
      </Step>
      <Step number="2">{children}</Step>
    </ol>
  );
}

const Step = ({ number, children }: { number: string; children: ReactNode }) => (
  <li className="flex gap-3">
    <span
      aria-hidden="true"
      className="grid size-5 shrink-0 place-items-center rounded-full bg-pick text-xs font-semibold"
    >
      {number}
    </span>
    <div className="flex flex-1 flex-col gap-2">{children}</div>
  </li>
);

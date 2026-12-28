import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useIntroduced } from "@/features/welcome/introduced.ts";
import { WelcomeBar } from "@/features/welcome/welcome-bar.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ArrowRightIcon } from "@/ui/icons.ts";
import { Guide } from "./guide.tsx";
import { SampleData } from "./sample-data.tsx";

export function SampleRoom({ children }: { children: ReactNode }) {
  return (
    <SampleData>
      <div className="flex h-dvh flex-col bg-background">
        <WelcomeBar step="try" />
        <Guide action={(done) => <ToOwnCode done={done} />} />
        <div className="titlebar-below min-h-0 flex-1 wide:pl-2">{children}</div>
      </div>
    </SampleData>
  );
}

function ToOwnCode({ done }: { done: boolean }) {
  const { t } = useLanguage();
  const [, setIntroduced] = useIntroduced();
  return (
    <Button
      variant={done ? "default" : "ghost"}
      render={<Link to="/welcome" />}
      onClick={() => setIntroduced("yes")}
      className={done ? "max-wide:w-full" : "text-muted-foreground max-wide:hidden"}
    >
      {t(done ? "guide.next" : "guide.skip")}
      <ArrowRightIcon aria-hidden="true" />
    </Button>
  );
}

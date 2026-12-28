import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ArrowRightIcon } from "@/ui/icons.ts";
import { Guide } from "./guide.tsx";
import { useIntroduced } from "./introduced.ts";
import { SampleBar } from "./sample-bar.tsx";
import { SampleData } from "./sample-data.tsx";

export function SampleRoom({ children }: { children: ReactNode }) {
  return (
    <SampleData>
      <div className="flex h-dvh flex-col bg-background">
        <SampleBar />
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
      render={<Link to="/" />}
      onClick={() => setIntroduced("yes")}
      className={done ? "max-wide:w-full" : "text-muted-foreground max-wide:hidden"}
    >
      {t(done ? "guide.next" : "guide.skip")}
      <ArrowRightIcon aria-hidden="true" />
    </Button>
  );
}

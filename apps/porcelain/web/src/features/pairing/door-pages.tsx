import { useMachine } from "@porcelain/client";
import { useWhenReady } from "@quintal/ui/web";
import { goThroughDoor } from "@/connection.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ComputersLink } from "./computers-link.tsx";
import { Lonely } from "./lonely.tsx";

export function AtTheDoor({ door, refused }: { door: string; refused: boolean }) {
  const { t } = useLanguage();
  useWhenReady(refused ? undefined : door, goThroughDoor);
  if (!refused) return <div aria-busy="true" className="min-h-dvh bg-background" />;
  return (
    <Lonely title={t("away.refused.title")} body={t("away.refused")}>
      <ComputersLink door={door} variant="default" />
    </Lonely>
  );
}

export function DoorUnreachable({ door }: { door: string }) {
  const { t } = useLanguage();
  const { isFetching, refetch } = useMachine();
  return (
    <Lonely title={t("unreachable.title")} body={t("away.lost")}>
      <div className="flex flex-wrap gap-2">
        <Button variant="default" loading={isFetching} onClick={() => void refetch()}>
          {t("app.retry")}
        </Button>
        <ComputersLink door={door} />
      </div>
    </Lonely>
  );
}

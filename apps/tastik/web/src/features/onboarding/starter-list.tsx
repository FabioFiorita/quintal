import { Card, CardContent, CardHeader } from "@quintal/ui/shadcn/card";
import { Input } from "@quintal/ui/shadcn/input";
import { Button, IconButton } from "@quintal/ui/web";
import type { RevealProps } from "@quintal/onboarding/web";
import { useStarterListEditor, type TastikOnboarding } from "@tastik/client";
import { limits } from "@tastik/contracts";
import { getRouteApi } from "@tanstack/react-router";
import { useLanguage } from "../../language.tsx";
import { PlusIcon, XIcon } from "../../ui/icons.ts";
import { ListBadge } from "../../ui/list-badge.tsx";

const route = getRouteApi("/welcome");

export function StarterListEditor({ answers }: RevealProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const { starterList: device } = route.useRouteContext();
  const list = useStarterListEditor(device, answers, t);
  if (list === undefined) return null;
  return (
    <Card>
      <CardHeader className="flex items-center gap-3">
        <ListBadge glyph={list.icon} tone={list.color} />
        <Input
          aria-label={t("onboarding.starterList.listName")}
          value={list.name}
          maxLength={limits.nameLength}
          onChange={(event) => list.rename(event.target.value)}
          className="text-base font-medium"
        />
      </CardHeader>
      <CardContent className="grid gap-4">
        <ul className="grid gap-2">
          {list.items.map((item) => (
            <li key={item.key} className="flex items-center gap-2">
              <Input
                aria-label={item.label}
                value={item.name}
                maxLength={limits.nameLength}
                ref={(input) => {
                  if (item.justAdded) input?.focus();
                }}
                onChange={(event) => item.rename(event.target.value)}
              />
              <IconButton
                label={item.removeLabel}
                className="text-muted-foreground"
                onClick={item.remove}
              >
                <XIcon />
              </IconButton>
            </li>
          ))}
        </ul>
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          onClick={list.addItem}
        >
          <PlusIcon data-icon="inline-start" />
          {t("onboarding.starterList.add")}
        </Button>
        <p className="text-sm text-muted-foreground">{list.sharing}</p>
      </CardContent>
    </Card>
  );
}

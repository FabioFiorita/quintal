import { Button } from "@quintal/ui/shadcn/button";
import { Card, CardContent, CardHeader } from "@quintal/ui/shadcn/card";
import { Input } from "@quintal/ui/shadcn/input";
import { IconButton } from "@quintal/ui/web";
import type { RevealProps } from "@quintal/onboarding/web";
import {
  starterList,
  starterListWords,
  useStarterListEditing,
  useStartingStarterList,
  useTastikClient,
  type TastikOnboarding,
} from "@tastik/client";
import { limits, type CreateStarterList } from "@tastik/contracts";
import { getRouteApi } from "@tanstack/react-router";
import { useLanguage } from "../../language.tsx";
import { PlusIcon, XIcon } from "../../ui/icons.ts";
import { ListBadge } from "../../ui/list-badge.tsx";

const route = getRouteApi("/welcome");

export function StarterListEditor({ answers }: RevealProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const client = useTastikClient();
  const { starterList: device } = route.useRouteContext();
  const start = useStartingStarterList(device, answers, starterListWords(t), () => client.newId());
  if (start.data === undefined) return null;
  return <Editing key={start.data.id} start={start.data} answers={answers} />;
}

function Editing({ start, answers }: { start: CreateStarterList } & RevealProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const { starterList: device } = route.useRouteContext();
  const { draft, rename, renameItem, removeItem, addItem } = useStarterListEditing(start, device);
  const list = starterList(answers);
  return (
    <Card>
      <CardHeader className="flex items-center gap-3">
        <ListBadge glyph={list.icon} tone={list.color} />
        <Input
          aria-label={t("onboarding.starterList.listName")}
          value={draft.name}
          maxLength={limits.nameLength}
          onChange={(event) => rename(event.target.value)}
          className="text-base font-medium"
        />
      </CardHeader>
      <CardContent className="grid gap-4">
        <ul className="grid gap-2">
          {draft.items.map((item, index) => (
            <li key={item.key} className="flex items-center gap-2">
              <Input
                aria-label={t("onboarding.starterList.itemName", { position: index + 1 })}
                value={item.name}
                maxLength={limits.nameLength}
                ref={(input) => {
                  if (input && item.key === `added-${draft.added}` && item.name === "")
                    input.focus();
                }}
                onChange={(event) => renameItem(item.key, event.target.value)}
              />
              <IconButton
                label={
                  item.name.trim() === ""
                    ? t("onboarding.starterList.removeEmpty", { position: index + 1 })
                    : t("onboarding.starterList.remove", { name: item.name.trim() })
                }
                className="text-muted-foreground"
                onClick={() => removeItem(item.key)}
              >
                <XIcon />
              </IconButton>
            </li>
          ))}
        </ul>
        <Button type="button" variant="outline" className="justify-self-start" onClick={addItem}>
          <PlusIcon data-icon="inline-start" />
          {t("onboarding.starterList.add")}
        </Button>
        <p className="text-sm text-muted-foreground">
          {starterListWords(t).sharing[list.sharedWith]}
        </p>
      </CardContent>
    </Card>
  );
}

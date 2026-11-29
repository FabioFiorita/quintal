import type { Greetings } from "@hello/contracts";
import { useHelloTranslation } from "@hello/i18n";
import { List, ListItem } from "../../ui/index.ts";

export function GreetingList({ greetings }: { greetings: Greetings }) {
  const t = useHelloTranslation();
  return (
    <List>
      {greetings.map(({ id, name }) => (
        <ListItem key={id}>{t("greetings.message", { name })}</ListItem>
      ))}
    </List>
  );
}

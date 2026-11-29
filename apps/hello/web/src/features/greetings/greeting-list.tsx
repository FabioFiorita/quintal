import type { Greetings } from "@hello/contracts";
import { List, ListItem } from "../../ui/index.ts";

export function GreetingList({ greetings }: { greetings: Greetings }) {
  return (
    <List>
      {greetings.map(({ id, message }) => (
        <ListItem key={id}>{message}</ListItem>
      ))}
    </List>
  );
}

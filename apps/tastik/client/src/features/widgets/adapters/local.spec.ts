import {
  createLocalTastikClient,
  createLocalTastikWorld,
  type LocalTastikClient,
} from "../../lists/adapters/local.ts";
import { testWidgetSnapshot } from "./testing.ts";

testWidgetSnapshot("in-memory widget snapshot", (sources) => {
  const world = createLocalTastikWorld();
  const people: LocalTastikClient[] = [];
  return {
    async person(account, name) {
      const client = createLocalTastikClient({ ...sources, world, account, name });
      people.push(client);
      return client;
    },
    async lapse(person) {
      people.find((client) => client === person)?.lapse();
    },
  };
});

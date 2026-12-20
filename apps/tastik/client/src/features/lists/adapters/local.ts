import type { CreateItem, CreateList } from "@tastik/contracts";
import type { TastikClient } from "../../../client.ts";
import { localAssistants } from "../../assistants/adapters/local.ts";
import { localV4Import } from "../../imports/adapters/local.ts";
import { localAi } from "./local-ai.ts";
import { localAttachments } from "./local-attachments.ts";
import { addItem, localItems } from "./local-items.ts";
import { addList, localLists } from "./local-lists.ts";
import { localSearch } from "./local-search.ts";
import { localSession, type LocalSessionOptions } from "./local-session.ts";
import { localSharing } from "./local-sharing.ts";
import { localTags } from "./local-tags.ts";
import { forgetAccount } from "./local-world.ts";

export type { TastikClientSources } from "./local-session.ts";
export {
  createLocalTastikWorld,
  type LocalTastikAi,
  type LocalTastikWorld,
} from "./local-world.ts";

export interface ListSeed extends Omit<CreateList, "id"> {
  readonly items?: readonly Omit<CreateItem, "id">[];
}

export interface LocalTastikClientOptions extends LocalSessionOptions {
  readonly lists?: readonly ListSeed[];
}

export function createLocalTastikClient(options: LocalTastikClientOptions = {}) {
  const session = localSession(options);
  const { world, account, subscription, signedIn, newId } = session;

  const owner = account.accountFor(options.account ?? "you@example.com");
  if (owner) {
    world.people.set(owner.id, owner);
    for (const { items = [], ...input } of [...(options.lists ?? [])].reverse()) {
      const list = addList(session, owner, { id: newId(), ...input });
      for (const item of items) addItem(session, owner, list.id, { id: newId(), ...item });
    }
  }

  return {
    newId,
    ai: world.ai,
    ...account.methods,
    ...subscription.methods,
    ...localLists(session),
    ...localItems(session),
    ...localTags(session),
    ...localSearch(session),
    ...localAttachments(session),
    ...localSharing(session),
    ...localAi(session),
    ...localV4Import(session),
    ...localAssistants(session),
    async changeName(input: Parameters<TastikClient["changeName"]>[0]) {
      const changed = await account.methods.changeName(input);
      signedIn();
      return changed;
    },
    async deleteAccount() {
      const me = signedIn();
      await account.methods.deleteAccount();
      forgetAccount(world, me.id);
    },
    lastEmail: account.lastEmail,
    anotherDevice: account.anotherDevice,
    openLink: account.openLink,
    subscribe: subscription.subscribe,
    lapse: subscription.lapse,
    holdNext: session.holdNext,
    failNext: session.failNext,
    forgetStarterList() {
      world.starterLists.delete(signedIn().id);
    },
  } satisfies TastikClient & Record<string, unknown>;
}

export type LocalTastikClient = ReturnType<typeof createLocalTastikClient>;

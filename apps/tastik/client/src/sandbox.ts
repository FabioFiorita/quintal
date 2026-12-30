import { socketInSandbox } from "@quintal/api/sandbox/client";
import {
  connectSandbox,
  joinSandbox,
  openSandbox,
  type Beginning,
  type Reach,
  type SandboxOptions,
} from "@quintal/sandbox/client";
import type { AssistantScope, CreateItem, CreateList } from "@tastik/contracts";
import type { TastikCommands } from "@tastik/server/sandbox/commands";
import type { TastikClient } from "./client.ts";
import { createTastikClient } from "./features/lists/adapters/http.ts";
import { openWebSocket } from "./features/live/socket.ts";

export interface ListSeed extends Omit<CreateList, "id"> {
  readonly items?: readonly Omit<CreateItem, "id">[];
}

const assistantCallback = "https://assistant.example/callback";
const verifierOfTheAssistant = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
export const proofOfTheAssistant = {
  code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  code_challenge_method: "S256",
} as const;

type Connected = ReturnType<typeof connectSandbox<TastikClient, TastikCommands>>;

function tastikControls<Sandbox extends Connected>({ client, ask, ...controls }: Sandbox) {
  const { host, fetch: send } = controls.place;
  let assistantId = "";

  async function registerAssistant({
    clientName,
    redirectUri,
  }: {
    clientName: string | null;
    redirectUri: string;
  }) {
    const response = await send(`${host}/api/oauth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        client_name: clientName ?? undefined,
        redirect_uris: [redirectUri],
      }),
    });
    ({ client_id: assistantId } = (await response.json()) as { client_id: string });
    return assistantId;
  }

  async function returnToAssistant(address: string) {
    const { origin, pathname, searchParams } = new URL(address);
    const answer = await send(`${host}/api/oauth/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: searchParams.get("code") ?? "",
        client_id: assistantId,
        redirect_uri: origin + pathname,
        code_verifier: verifierOfTheAssistant,
      }).toString(),
    });
    if (!answer.ok) throw new Error(`The assistant didn't connect: ${await answer.text()}`);
  }

  return {
    ...client,
    ...controls,
    limitAiTo: (limit: number) => ask("limitAiTo", limit),
    forgetStarterList: () => ask("forgetStarterList"),
    registerAssistant,
    returnToAssistant,
    async connectAssistant(clientName: string | null, scope: AssistantScope) {
      const clientId = await registerAssistant({ clientName, redirectUri: assistantCallback });
      const { redirectTo } = await client.approveOAuthConsent(
        {
          response_type: "code",
          client_id: clientId,
          redirect_uri: assistantCallback,
          ...proofOfTheAssistant,
        },
        scope,
      );
      await returnToAssistant(redirectTo);
    },
  };
}

export function connectTastikSandbox(
  options: Partial<Reach> & {
    readonly host: string;
    readonly connect: (reach: Reach) => TastikClient;
  },
) {
  return tastikControls(connectSandbox<TastikClient, TastikCommands>(options));
}

export type TastikSandbox = ReturnType<typeof connectTastikSandbox>;

interface Seeds {
  readonly lists?: readonly ListSeed[];
  readonly signedIn?: boolean;
}

export type TastikPerson = Beginning & Seeds;

async function beginWith<Sandbox extends TastikSandbox>(
  { lists = [], signedIn = true, ...person }: TastikPerson,
  begin: (beginning: Beginning) => Promise<Sandbox>,
) {
  const seedsThenLapses = lists.length > 0 && person.subscribed === false;
  const sandbox = await begin(seedsThenLapses ? { ...person, subscribed: true } : person);
  for (const { items = [], ...list } of lists.toReversed()) {
    const { id } = await sandbox.createList({ id: sandbox.newId(), ...list });
    for (const item of items) await sandbox.createItem(id, { id: sandbox.newId(), ...item });
  }
  if (seedsThenLapses) await sandbox.lapse({ hadPlan: false });
  if (!signedIn) await sandbox.signOut();
  return sandbox;
}

export function anotherPerson({ place }: Pick<TastikSandbox, "place">, person: TastikPerson) {
  return beginWith(person, async (beginning) =>
    tastikControls(await joinSandbox<TastikClient, TastikCommands>(place, beginning)),
  );
}

export function openTastikSandbox({
  host,
  newId,
  now,
  ...person
}: TastikPerson & Pick<SandboxOptions<TastikClient>, "host" | "now"> & { newId: () => string }) {
  return beginWith(person, async (beginning) =>
    tastikControls(
      await openSandbox<TastikClient, TastikCommands>({
        ...beginning,
        host,
        now,
        connect: (reach) =>
          createTastikClient(host, {
            ...reach,
            newId,
            openLiveSocket: (url, events) => openWebSocket(socketInSandbox(url, reach), events),
          }),
      }),
    ),
  );
}

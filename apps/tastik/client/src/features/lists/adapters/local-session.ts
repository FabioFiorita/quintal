import { stopIfAborted } from "@quintal/api/client/local";
import { localSession, type LocalSessionOptions } from "@quintal/subscriptions/client/local";
import { limits as fairUseLimits } from "@tastik/contracts";
import type { TastikClient } from "../../../client.ts";
import { tastik } from "../../../product.ts";
import { createLocalTastikWorld, type LocalTastikWorld, type Person } from "./local-world.ts";

export interface TastikClientSources {
  now(): string;
  newId(): string;
  limits?: {
    listsPerAccount: number;
    itemsPerList: number;
    tagsPerList: number;
    searchResults: number;
    collaboratorsPerList?: number;
    attachmentBytes?: number;
    storageBytes?: number;
    trialStorageBytes?: number;
    aiRequestsPerMonth?: number;
  };
}

export interface LocalSignInOptions extends Partial<TastikClientSources>, LocalSessionOptions {
  readonly world?: LocalTastikWorld;
}

export type Operation = keyof TastikClient;

function localId() {
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (digit) =>
    (Number(digit) ^ (Math.floor(Math.random() * 16) >> (Number(digit) / 4))).toString(16),
  );
}

export function localSignIn(options: LocalSignInOptions) {
  const world = options.world ?? createLocalTastikWorld();
  const session = localSession<Operation>(tastik, {
    ...options,
    newAccountId: options.newAccountId ?? world.newAccountId,
  });

  function signedIn(): Person {
    const person = session.account.signedInAccount();
    world.people.set(person.id, person);
    world.plans.set(person.id, session.subscription);
    return person;
  }

  async function begin(operation: Operation, signal?: AbortSignal) {
    stopIfAborted(signal);
    await session.runNext(operation);
    const { id } = signedIn();
    await world.seeded;
    stopIfAborted(signal);
    return id;
  }

  return {
    ...session,
    world,
    limits: { ...fairUseLimits, ...options.limits },
    now: () => options.now?.() ?? new Date().toISOString(),
    newId: () => options.newId?.() ?? localId(),
    signedIn,
    begin,
  };
}

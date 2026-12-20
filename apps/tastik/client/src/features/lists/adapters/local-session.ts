import { localAccount, type LocalAccountOptions } from "@quintal/auth/client/local";
import {
  localSubscription,
  type LocalSubscriptionOptions,
} from "@quintal/subscriptions/client/local";
import { limits as fairUseLimits } from "@tastik/contracts";
import type { TastikClient } from "../../../client.ts";
import { TastikApiError } from "../../../errors.ts";
import { tastikAccount } from "../../account/setup.ts";
import { fail } from "./local-answers.ts";
import {
  changeRefusal,
  createLocalTastikWorld,
  findList,
  type ChangeAccess,
  type LocalTastikWorld,
  type Person,
  type StoredList,
} from "./local-world.ts";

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
    aiRequestsPerMonth?: number;
  };
}

export interface LocalSessionOptions
  extends Partial<TastikClientSources>, LocalAccountOptions, LocalSubscriptionOptions {
  readonly world?: LocalTastikWorld;
}

export type Operation = keyof TastikClient;

export const localOrigin = "http://tastik.local";

function localId() {
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (digit) =>
    (Number(digit) ^ (Math.floor(Math.random() * 16) >> (Number(digit) / 4))).toString(16),
  );
}

function stopIfAborted(signal: AbortSignal | undefined) {
  if (signal?.aborted) throw signal.reason ?? new Error("The request was aborted.");
}

export function localSession(options: LocalSessionOptions) {
  const world = options.world ?? createLocalTastikWorld();
  const nextCall = new Map<Operation, () => Promise<void>>();

  function setNext(operation: Operation, action: () => Promise<void>) {
    if (nextCall.has(operation)) throw new Error(`A ${operation} control is already queued.`);
    nextCall.set(operation, action);
  }

  async function runNext(operation: Operation) {
    const action = nextCall.get(operation);
    nextCall.delete(operation);
    await action?.();
  }

  const account = localAccount(
    { ...options, newAccountId: options.newAccountId ?? world.newAccountId },
    { ...tastikAccount, origin: localOrigin },
    runNext,
  );
  const subscription = localSubscription(options, {
    refused: (status, error) => new TastikApiError(status, { error }),
    runNext,
    requireAccount: () => account.requireAccount(),
  });

  function signedIn(): Person {
    const person = account.signedInAccount();
    world.people.set(person.id, person);
    world.subscribed.set(person.id, subscription.active);
    return person;
  }

  async function begin(operation: Operation) {
    await runNext(operation);
    return signedIn();
  }

  async function beginRead(operation: Operation, signal: AbortSignal | undefined) {
    stopIfAborted(signal);
    const me = await begin(operation);
    stopIfAborted(signal);
    return me;
  }

  async function beginSubscribed(operation: Operation) {
    const me = await begin(operation);
    subscription.requireSubscription();
    return me;
  }

  async function changeList<Result>(
    operation: Operation,
    listId: string,
    access: ChangeAccess,
    change: (me: Person, list: StoredList) => Result,
  ): Promise<Result> {
    const me = await begin(operation);
    const list = findList(world, me, listId);
    const refusal = changeRefusal(world, me, list, access);
    if (refusal) fail(402, refusal);
    return change(me, list);
  }

  function holdNext(operation: Operation) {
    let resolve = () => {};
    const promise = new Promise<void>((done) => {
      resolve = done;
    });
    setNext(operation, () => promise);
    return resolve;
  }

  function failNext(operation: Operation, error: Error) {
    setNext(operation, () => Promise.reject(error));
  }

  return {
    world,
    account,
    subscription,
    limits: { ...fairUseLimits, ...options.limits },
    now: () => options.now?.() ?? new Date().toISOString(),
    newId: () => options.newId?.() ?? localId(),
    signedIn,
    begin,
    beginRead,
    beginSubscribed,
    changeList,
    holdNext,
    failNext,
  };
}

export type LocalSession = ReturnType<typeof localSession>;

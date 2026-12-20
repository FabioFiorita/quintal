import { localControls, stopIfAborted } from "@quintal/api/client/local";
import { localAccount, type LocalAccountOptions } from "@quintal/auth/client/local";
import {
  localSubscription,
  type LocalPlan,
  type LocalSubscriptionOptions,
} from "@quintal/subscriptions/client/local";
import { limits as fairUseLimits } from "@tastik/contracts";
import type { TastikClient } from "../../../client.ts";
import { TastikApiError } from "../../../errors.ts";
import { tastikAccount } from "../../account/setup.ts";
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

export function localSignIn(options: LocalSessionOptions) {
  const world = options.world ?? createLocalTastikWorld();
  const controls = localControls<Operation>();
  const account = localAccount(
    { ...options, newAccountId: options.newAccountId ?? world.newAccountId },
    { ...tastikAccount, origin: localOrigin },
    controls.runNext,
  );
  const subscription = localSubscription(options, {
    refused: (status, error) => new TastikApiError(status, { error }),
    runNext: controls.runNext,
    requireAccount: () => account.requireAccount(),
  });
  let trial = options.inFreeTrial ?? false;

  function signedIn(): Person {
    const person = account.signedInAccount();
    world.people.set(person.id, person);
    world.plans.set(person.id, {
      active: subscription.active,
      inFreeTrial: () => subscription.active() && trial,
    });
    return person;
  }

  async function begin(operation: Operation, signal?: AbortSignal) {
    stopIfAborted(signal);
    await controls.runNext(operation);
    const { id } = signedIn();
    await world.seeded;
    stopIfAborted(signal);
    return id;
  }

  return {
    world,
    controls,
    account,
    subscription,
    subscribe: (plan?: LocalPlan) => {
      if (plan) trial = plan.trial ?? false;
      subscription.subscribe(plan);
    },
    limits: { ...fairUseLimits, ...options.limits },
    now: () => options.now?.() ?? new Date().toISOString(),
    newId: () => options.newId?.() ?? localId(),
    signedIn,
    begin,
  };
}

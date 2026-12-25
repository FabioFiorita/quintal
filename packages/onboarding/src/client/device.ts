import { keptOnDevice, type DeviceStorage, type KeptOnDevice } from "@quintal/api/client";
import { sessionSchema } from "@quintal/auth/contracts";
import { hashKey, type QueryClient, type QueryKey } from "@tanstack/react-query";
import type { z } from "zod";
import { savedJourneySchema, type SavedJourney } from "../contracts/flow.ts";

export interface OnboardingOnDevice extends KeptOnDevice<SavedJourney> {
  readonly flow: string;
}

function neverConfirmed(session: unknown) {
  return sessionSchema.safeParse(session).data?.account.emailVerified === false;
}

interface Keep {
  readonly value: <Schema extends z.ZodType>(
    key: string,
    schema: Schema,
  ) => KeptOnDevice<z.input<Schema>>;
  readonly journey: (flow: { readonly id: string }) => OnboardingOnDevice;
}

export function keptUntilSignOut<Values>(storage: DeviceStorage, declare: (keep: Keep) => Values) {
  const kept: { readonly forget: () => Promise<void> }[] = [];

  function value<Schema extends z.ZodType>(
    key: string,
    schema: Schema,
  ): KeptOnDevice<z.input<Schema>> {
    type Value = z.input<Schema>;
    const device = keptOnDevice<Value, null>(storage, key, {
      start: null,
      read: (saved) => (schema.safeParse(saved).success ? (saved as Value) : undefined),
    });
    kept.push(device);
    return {
      ...device,
      save: (next) => {
        const checked = schema.safeParse(next);
        return checked.success ? device.save(next) : Promise.reject(checked.error);
      },
    };
  }

  function journey(flow: { readonly id: string }): OnboardingOnDevice {
    return { flow: flow.id, ...value(`onboarding.${flow.id}`, savedJourneySchema) };
  }

  function forgetOnSignOut(queryClient: QueryClient, sessionKey: QueryKey) {
    const session = hashKey(sessionKey);
    let current: unknown = queryClient.getQueryData(sessionKey) ?? null;
    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "removed" || event.query.queryHash !== session) return;
      const ended = current;
      current = event.query.state.data ?? null;
      if (ended == null || current != null || neverConfirmed(ended)) return;
      for (const device of kept) void device.forget();
    });
  }

  return { ...declare({ value, journey }), forgetOnSignOut };
}

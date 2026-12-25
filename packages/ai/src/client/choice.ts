import { keptOnDevice, type DeviceStorage, type KeptOnDevice } from "@quintal/api/client";
import { z } from "zod";

export interface AiChoice {
  readonly enabled: boolean;
  readonly consented: boolean;
}

export interface AiChoiceOnDevice extends Pick<
  KeptOnDevice<AiChoice, AiChoice>,
  "current" | "saved" | "subscribe"
> {
  readonly allow: () => Promise<void>;
  readonly setEnabled: (enabled: boolean) => Promise<void>;
}

export const aiChoiceStorageKey = "ai-choice";

const storedSchema = z.object({ enabled: z.boolean(), aiConsent: z.boolean().default(false) });

export function aiChoiceOnDevice(storage: DeviceStorage): AiChoiceOnDevice {
  const { current, saved, save, subscribe } = keptOnDevice<AiChoice, AiChoice>(
    storage,
    aiChoiceStorageKey,
    {
      start: { enabled: true, consented: false },
      read: (stored) => {
        const { data } = storedSchema.safeParse(stored);
        return data && { enabled: data.enabled, consented: data.aiConsent };
      },
      write: ({ enabled, consented }) => ({ enabled, aiConsent: consented }),
    },
  );
  return {
    current,
    saved,
    subscribe,
    allow: () => save({ enabled: true, consented: true }),
    setEnabled: (enabled) => save({ enabled, consented: false }),
  };
}

const allowed: unique symbol = Symbol("the person allowed AI");

export interface AiPermission {
  readonly [allowed]: true;
}

const permitted: AiPermission = { [allowed]: true };

export function permissionGiven({ enabled, consented }: AiChoice): AiPermission | undefined {
  return enabled && consented ? permitted : undefined;
}

export async function askBeforeAi(
  choice: AiChoiceOnDevice,
  ask: () => Promise<boolean>,
): Promise<AiPermission | undefined> {
  const saved = await choice.saved();
  if (saved.consented || !saved.enabled) return permissionGiven(saved);
  if (!(await ask())) return undefined;
  await choice.allow();
  return permitted;
}

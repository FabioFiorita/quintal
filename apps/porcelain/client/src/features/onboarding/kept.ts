import type { DeviceStorage } from "@quintal/api/client";
import { keptUntilSignOut } from "@quintal/onboarding/client";
import { porcelainOnboarding } from "./flow.ts";

export const firstRunOnDevice = (storage: DeviceStorage) =>
  keptUntilSignOut(storage, ({ journey }) => ({ onboarding: journey(porcelainOnboarding) }));

export type FirstRunOnDevice = ReturnType<typeof firstRunOnDevice>;

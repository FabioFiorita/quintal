import type { DeviceStorage, KeptOnDevice } from "@quintal/api/client";
import { keptForAccount, type KeepValue } from "@quintal/auth/client";
import { savedJourneySchema, type SavedJourney } from "../contracts/flow.ts";

export interface OnboardingOnDevice extends KeptOnDevice<SavedJourney> {
  readonly flow: string;
}

interface Keep {
  readonly value: KeepValue;
  readonly journey: (flow: { readonly id: string }) => OnboardingOnDevice;
}

export function keptUntilSignOut<Values>(storage: DeviceStorage, declare: (keep: Keep) => Values) {
  return keptForAccount(storage, (value) =>
    declare({
      value,
      journey: ({ id }) => ({ flow: id, ...value(`onboarding.${id}`, savedJourneySchema) }),
    }),
  );
}

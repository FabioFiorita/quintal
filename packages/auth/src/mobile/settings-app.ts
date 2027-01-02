import type { UseQueryResult } from "@tanstack/react-query";
import type {
  ChangeName,
  ChangePassword,
  Session,
  SignOutDevice,
  SignedInDevice,
} from "../contracts/schemas.ts";
import type { AccountMutation } from "../client/account-mutation.ts";
import type { AccountExitOptions } from "./account-exit.tsx";
import type { AccountSignInMethods } from "./sign-in-methods.tsx";
import type { PhoneStore } from "./store.types.ts";
import type { TwoStepScreenProps } from "./two-step.tsx";

export type DevicesMutation<Input> = AccountMutation<Input> & {
  isError: boolean;
  variables?: Input;
};

export interface SettingsDevices {
  list: Pick<UseQueryResult<SignedInDevice[]>, "data" | "isError" | "refetch">;
  signOutOne: DevicesMutation<SignOutDevice>;
  signOutOthers: DevicesMutation<void>;
}

export interface SettingsApp extends AccountExitOptions {
  signInMethods: AccountSignInMethods;
  changeName: AccountMutation<ChangeName, Session>;
  changePassword: AccountMutation<ChangePassword>;
  twoStep: Pick<TwoStepScreenProps, "setUpTwoFactor" | "confirmTwoFactor" | "turnOffTwoFactor">;
  devices: SettingsDevices;
  nameDetail?: string | undefined;
  help: HelpLinks;
}

export interface HelpLinks {
  store?: PhoneStore | undefined;
  supportEmail: string;
  privacy?: (() => void) | undefined;
  terms?: (() => void) | undefined;
  systemSettings?: (() => void) | undefined;
}

export const settingsRoutes = {
  security: "/account/security",
  name: "/account/name",
  twoStep: "/account/two-step",
  password: "/account/password",
  devices: "/account/devices",
  help: "/account/help",
} as const;

import type { UseQueryResult } from "@tanstack/react-query";
import type {
  ChangeName,
  ChangePassword,
  Session,
  SignOutDevice,
  SignedInDevice,
} from "../contracts/schemas.ts";
import type { AccountMutation } from "../client/screen-product.ts";
import type { AccountSignInMethods } from "./sign-in-methods.tsx";
import type { TwoStepScreenProps } from "./two-step.tsx";
import type { AccountScreenProduct } from "./wording.ts";

export type DevicesMutation<Input> = AccountMutation<Input> & {
  isError: boolean;
  variables?: Input;
};

export interface SettingsDevices {
  list: Pick<UseQueryResult<SignedInDevice[]>, "data" | "isError" | "refetch">;
  signOutOne: DevicesMutation<SignOutDevice>;
  signOutOthers: DevicesMutation<void>;
}

export interface SettingsApp {
  product: AccountScreenProduct;
  locale: string;
  session: Session | null | undefined;
  signInMethods: AccountSignInMethods;
  changeName: AccountMutation<ChangeName, Session>;
  changePassword: AccountMutation<ChangePassword>;
  twoStep: Pick<TwoStepScreenProps, "setUpTwoFactor" | "confirmTwoFactor" | "turnOffTwoFactor">;
  signOut: AccountMutation<void>;
  devices: SettingsDevices;
  deleteAccount: AccountMutation<void>;
  deleteNotice?: string | null;
  deleteAlternative?: { label: string; onPress: () => void };
  nameDetail?: string;
  help: HelpLinks;
}

export interface HelpLinks {
  support: () => void;
  rate: () => void;
  share: () => void;
  privacy: () => void;
  terms: () => void;
  systemSettings?: () => void;
}

export const settingsRoutes = {
  security: "/account/security",
  name: "/account/name",
  twoStep: "/account/two-step",
  password: "/account/password",
  devices: "/account/devices",
  help: "/account/help",
} as const;

import type { ChangeName, Session } from "../contracts/schemas.ts";
import type { AccountMutation } from "../client/screen-product.ts";
import type { AccountSignInMethods } from "./sign-in-methods.tsx";
import type { TwoStepScreenProps } from "./two-step.tsx";
import type { AccountScreenProduct } from "./wording.ts";

export interface SettingsApp {
  product: AccountScreenProduct;
  session: Session | null | undefined;
  signInMethods: AccountSignInMethods;
  changeName: AccountMutation<ChangeName, Session>;
  twoStep: Pick<TwoStepScreenProps, "setUpTwoFactor" | "confirmTwoFactor" | "turnOffTwoFactor">;
  signOut: AccountMutation<void>;
  signOutEverywhere: AccountMutation<void>;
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
  help: "/account/help",
} as const;

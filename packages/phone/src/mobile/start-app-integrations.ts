import AsyncStorage from "@react-native-async-storage/async-storage";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { createNativeSignIn } from "@quintal/auth/native-sign-in/mobile";
import type { EventSchemas } from "@quintal/integrations/analytics";
import { createExpoHaptics } from "@quintal/integrations/haptics/mobile";
import type * as KeptOnDevice from "@quintal/integrations/mobile/kept-on-device";
import { startReporting } from "@quintal/integrations/mobile/start-reporting";
import {
  createReviewPrompt,
  type ReviewRule,
  type StoreReview,
} from "@quintal/integrations/review";
import { Platform } from "react-native";
import type { AppIntegrations } from "./app-integrations.tsx";

export interface AppBuildSettings {
  postHogKey: string | undefined;
  googleWebClientId: string | undefined;
  googleIosClientId: string | undefined;
}

export type LocalIntegrations<Schemas extends EventSchemas> = Omit<
  AppIntegrations<Schemas>,
  "reviewPrompt"
> & { review: StoreReview };

export interface AppIntegrationsOptions<Schemas extends EventSchemas, Local> {
  product: { readonly name: string };
  eventSchemas: Schemas;
  reviewRule: ReviewRule;
  settings: AppBuildSettings;
  develop: ((nativeSignIn: NativeSignIn) => Local) | undefined;
  keptOnDevice: typeof KeptOnDevice | undefined;
}

export function startAppIntegrations<
  Schemas extends EventSchemas,
  Local extends LocalIntegrations<Schemas>,
>({
  product: { name },
  eventSchemas,
  reviewRule,
  settings,
  develop,
  keptOnDevice,
}: AppIntegrationsOptions<Schemas, Local>): AppIntegrations<Schemas> & Partial<Local> {
  const key = settings.postHogKey;
  const nativeSignIn = createNativeSignIn({
    platform: Platform.OS,
    google: { webClientId: settings.googleWebClientId, iosClientId: settings.googleIosClientId },
  });
  const reviewPrompt = (review: StoreReview) =>
    createReviewPrompt({ review, storage: AsyncStorage, rule: reviewRule });
  if (develop && !key?.trim()) {
    const local = develop(nativeSignIn);
    return { ...local, reviewPrompt: reviewPrompt(local.review) };
  }
  const { review, ...reporting } = keptOnDevice
    ? keptOnDevice.keepReportingOnDevice({ name, key, eventSchemas })
    : startReporting({ name, key, eventSchemas, storage: AsyncStorage });
  return {
    ...reporting,
    nativeSignIn,
    haptics: createExpoHaptics(),
    reviewPrompt: reviewPrompt(review),
  } as AppIntegrations<Schemas> & Partial<Local>;
}

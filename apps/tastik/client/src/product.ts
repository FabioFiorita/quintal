import { productClient } from "@quintal/subscriptions/client";
import {
  accountPreferencesSchema,
  listDetailSchema,
  listsSchema,
  v4ActiveListsSchema,
  type ApiError,
} from "@tastik/contracts";
import type { TastikClient } from "./client.ts";

export const tastik = productClient<TastikClient, ApiError>()({
  name: "Tastik",
  appPath: "/app",
  offlineQueries: {
    assistants: null,
    "attachment-file": null,
    "attachment-thumbnail": null,
    invitations: null,
    lists: { all: listsSchema, each: listDetailSchema },
    "oauth-consent": null,
    preferences: { all: accountPreferencesSchema },
    "v4-active-lists": { all: v4ActiveListsSchema.nullable() },
  },
});

export const {
  ApiError: TastikApiError,
  ContractError: TastikContractError,
  OfflineError: TastikOfflineError,
  refusal,
  refusedWith,
  useClient: useTastikClient,
} = tastik;

export type TastikApiError = InstanceType<typeof TastikApiError>;

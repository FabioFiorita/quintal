import {
  legacyImportStatusSchema,
  medicinesSchema,
  peopleSchema,
  todaySchema,
  type ApiError,
} from "@capshug/contracts";
import { productClient } from "@quintal/subscriptions/client";
import type { CapshugClient } from "./client.ts";

export const capshug = productClient<CapshugClient, ApiError>()({
  name: "Capshug",
  appPath: "",
  offlineQueries: {
    achievements: null,
    "catalog-medicines": null,
    day: { each: todaySchema },
    history: null,
    imports: { each: legacyImportStatusSchema.shape.receipt },
    medicines: { all: medicinesSchema },
    people: { all: peopleSchema },
    "reminder-preferences": null,
    report: null,
  },
});

export const {
  ApiError: CapshugApiError,
  ContractError: CapshugContractError,
  OfflineError: CapshugOfflineError,
  refusal,
  refusedWith,
  useClient: useCapshugClient,
} = capshug;

export type CapshugApiError = InstanceType<typeof CapshugApiError>;

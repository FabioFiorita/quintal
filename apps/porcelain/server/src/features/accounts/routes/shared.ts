import { cloudErrorSchema, type CloudErrorCode } from "@porcelain/contracts";
import {
  errorAnswers,
  guardedRoutes,
  requireAccount,
  validatedRoutes,
  type AccountEnv,
  type SignedInDependencies,
} from "@quintal/api/server";
import type { MachineStore } from "../../machines/domain.ts";
import type { PreferenceStore } from "../../preferences/domain.ts";
import type { SyncedTopicStore } from "../../synced-topics/domain.ts";

export interface CloudDependencies extends SignedInDependencies {
  machines: MachineStore;
  preferences: PreferenceStore;
  syncedTopics: SyncedTopicStore;
  now: () => string;
}

interface CloudEnv extends AccountEnv {
  Bindings: CloudDependencies;
}

export const accountRoutes = () =>
  guardedRoutes(validatedRoutes<CloudEnv, CloudErrorCode>(["local_only_project"]), [
    requireAccount(),
  ]);

export const errors = errorAnswers(cloudErrorSchema, {
  400: "The input is invalid, or belongs to a project that stays on its machine",
  401: "Not signed in",
  429: "Too many changes; wait a moment",
});

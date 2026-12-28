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

export interface CloudDependencies extends SignedInDependencies {
  machines: MachineStore;
  preferences: PreferenceStore;
  now: () => string;
}

interface CloudEnv extends AccountEnv {
  Bindings: CloudDependencies;
}

export const accountRoutes = () =>
  guardedRoutes(validatedRoutes<CloudEnv, CloudErrorCode>(), [requireAccount()]);

export const errors = errorAnswers(cloudErrorSchema, {
  400: "The input is invalid",
  401: "Not signed in",
  429: "Too many changes; wait a moment",
});

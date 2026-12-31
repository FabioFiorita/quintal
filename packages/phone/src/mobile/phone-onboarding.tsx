import { AccountButton } from "@quintal/auth/mobile";
import { appOnboarding, type AppSteps } from "./app-onboarding.tsx";

export const phoneOnboarding = (steps: Required<Omit<AppSteps, "settings">>) =>
  appOnboarding({ ...steps, settings: <AccountButton /> });

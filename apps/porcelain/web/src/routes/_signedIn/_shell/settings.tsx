import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/features/settings/settings-page.tsx";

export const Route = createFileRoute("/_signedIn/_shell/settings")({ component: SettingsPage });

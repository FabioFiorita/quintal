import { createContext, useContext, type ReactNode } from "react";
import type { Platform } from "./platform.ts";

const PlatformContext = createContext<Platform | undefined>(undefined);

export function PlatformProvider({
  platform,
  children,
}: {
  platform: Platform;
  children: ReactNode;
}) {
  return <PlatformContext value={platform}>{children}</PlatformContext>;
}

export function usePlatform() {
  const platform = useContext(PlatformContext);
  if (!platform) throw new Error("PlatformProvider is missing.");
  return platform;
}

export type { Platform, PlatformBridge } from "./platform.ts";

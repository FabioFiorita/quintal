import AsyncStorage from "@react-native-async-storage/async-storage";
import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { addNetworkStateListener, getNetworkStateAsync } from "expo-network";
import { AppState } from "react-native";
import type { OfflineStorage } from "../client/offline.ts";

export type KeepOffline = (
  queryClient: QueryClient,
  storage: OfflineStorage,
) => Promise<() => void>;

export function followNetwork() {
  onlineManager.setEventListener((setOnline) => {
    const network = addNetworkStateListener((state) => {
      if (AppState.currentState === "active") setOnline(!!state.isConnected);
    });
    const app = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      void getNetworkStateAsync().then(
        (current) => setOnline(!!current.isConnected),
        () => undefined,
      );
    });
    return () => {
      network.remove();
      app.remove();
    };
  });
}

export async function restoreOffline(queryClient: QueryClient, keepOffline?: KeepOffline) {
  const network = await getNetworkStateAsync();
  onlineManager.setOnline(!!network.isConnected);
  return keepOffline?.(queryClient, AsyncStorage);
}

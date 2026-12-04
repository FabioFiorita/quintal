import AsyncStorage from "@react-native-async-storage/async-storage";
import { keepOffline } from "@capshug/client";
import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { addNetworkStateListener, getNetworkStateAsync } from "expo-network";

export function followNetwork() {
  onlineManager.setEventListener((setOnline) => {
    const subscription = addNetworkStateListener((state) => setOnline(!!state.isConnected));
    return () => subscription.remove();
  });
}

export async function restoreOffline(queryClient: QueryClient, keepsData: boolean) {
  const network = await getNetworkStateAsync();
  onlineManager.setOnline(!!network.isConnected);
  return keepsData ? keepOffline(queryClient, AsyncStorage) : undefined;
}

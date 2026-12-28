import { ConnectScreen } from "../features/connect/connect-screen.tsx";
import { HomeScreen } from "../features/home/home-screen.tsx";
import { useConnection } from "../kept.ts";

export default function Index() {
  return useConnection() ? <HomeScreen /> : <ConnectScreen />;
}

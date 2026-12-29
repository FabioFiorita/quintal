import { ComputersScreen } from "../features/account/computers-screen.tsx";
import { ConnectScreen } from "../features/connect/connect-screen.tsx";
import { HomeScreen } from "../features/home/home-screen.tsx";
import { useAccountSession, useConnected } from "../kept.ts";

export default function Index() {
  const signedIn = useAccountSession();
  if (useConnected()) return <HomeScreen />;
  return signedIn ? <ComputersScreen /> : <ConnectScreen />;
}

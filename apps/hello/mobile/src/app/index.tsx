import { useLocalSearchParams } from "expo-router";
import { MobileGreetings } from "../features/greetings/mobile-greetings.tsx";

export default function Index() {
  const { verify } = useLocalSearchParams<{ verify?: string }>();
  const scenario = __DEV__ ? verify : undefined;
  return <MobileGreetings key={scenario} scenario={scenario} />;
}

import { useLocalSearchParams } from "expo-router";
import { ForgotPasswordScreen } from "../features/sign-in/screen.tsx";

export default function ForgotPasswordRoute() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  return <ForgotPasswordScreen email={email} />;
}

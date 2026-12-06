import { TwoStepScreen as SharedTwoStepScreen } from "@quintal/auth/mobile";
import {
  useConfirmTwoFactor,
  useSession,
  useSetUpTwoFactor,
  useTurnOffTwoFactor,
} from "@capshug/client";
import { useRouter } from "expo-router";
import { useAccountScreenProduct } from "./product.ts";

export function TwoStepScreen() {
  const router = useRouter();
  return (
    <SharedTwoStepScreen
      product={useAccountScreenProduct()}
      session={useSession().data}
      setUpTwoFactor={useSetUpTwoFactor()}
      confirmTwoFactor={useConfirmTwoFactor()}
      turnOffTwoFactor={useTurnOffTwoFactor()}
      onDone={() => router.back()}
    />
  );
}

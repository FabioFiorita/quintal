import { ImportScreen } from "../features/import/screens.ts";
import { useProQuestion } from "../features/paywall/screens.ts";

export default function ImportRoute() {
  return <ImportScreen LastStep={useProQuestion()} />;
}

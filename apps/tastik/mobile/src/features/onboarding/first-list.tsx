import { useSavedOnboarding } from "@quintal/phone";
import { TryListProvider, useSubscription } from "@tastik/client";
import {
  IconButton,
  Loading,
  useCloseWhenSubscribed,
  useGoBack,
  useLanguage,
} from "../../ui/index.ts";
import { FirstRun } from "./screen.tsx";

const fromFirstQuestion = { step: "promise", answers: {} };
const accountSteps = ["promise", "save_list", "confirm_email"] as const;

export function FirstListScreen() {
  const { t } = useLanguage();
  const goBack = useGoBack();
  const saved = useSavedOnboarding();
  useCloseWhenSubscribed(useSubscription().data?.active === true, "account");
  if (saved === undefined) return <Loading label={t("app.title")} />;
  return (
    <TryListProvider>
      <FirstRun
        saved={saved ?? fromFirstQuestion}
        leftOut={accountSteps}
        settings={<IconButton icon="close" label={t("app.close")} onPress={goBack} />}
      />
    </TryListProvider>
  );
}

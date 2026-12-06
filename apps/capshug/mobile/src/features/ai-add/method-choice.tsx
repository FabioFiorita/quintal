import { Button, ChoiceCards, useLanguage } from "../../ui/index.ts";

export type Method = "photo" | "describe" | "byHand";

export function MethodChoice({
  method,
  onChange,
  onContinue,
}: {
  method: Method;
  onChange: (method: Method) => void;
  onContinue: () => void;
}) {
  const { t } = useLanguage();
  return (
    <>
      <ChoiceCards
        label={t("aiAdd.methods")}
        value={method}
        onChange={onChange}
        options={[
          {
            value: "photo",
            icon: "camera",
            title: t("aiAdd.photo"),
            detail: t("aiAdd.photoDetail"),
          },
          {
            value: "describe",
            icon: "describe",
            title: t("aiAdd.describe"),
            detail: t("aiAdd.describeDetail"),
          },
          {
            value: "byHand",
            icon: "byHand",
            title: t("aiAdd.addManually"),
            detail: t("aiAdd.byHandDetail"),
          },
        ]}
      />
      <Button label={t("aiAdd.continue")} onPress={onContinue} />
    </>
  );
}

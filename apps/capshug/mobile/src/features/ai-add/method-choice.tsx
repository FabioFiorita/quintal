import { CardMark, ChoiceCards, MainAction, useLanguage } from "../../ui/index.ts";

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
        picked={[method]}
        onChange={([chosen]) => {
          if (chosen) onChange(chosen);
        }}
        mark={(option, picked) => <CardMark glyph={option} picked={picked} />}
        options={[
          { value: "photo", label: t("aiAdd.photo"), detail: t("aiAdd.photoDetail") },
          { value: "describe", label: t("aiAdd.describe"), detail: t("aiAdd.describeDetail") },
          { value: "byHand", label: t("aiAdd.addManually"), detail: t("aiAdd.byHandDetail") },
        ]}
      />
      <MainAction label={t("aiAdd.continue")} onPress={onContinue} />
    </>
  );
}

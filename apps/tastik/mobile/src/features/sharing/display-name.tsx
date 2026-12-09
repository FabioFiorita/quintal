import { NameForm as SharedNameForm } from "@quintal/auth/mobile";
import { useChangeName, useSession } from "@tastik/client";
import { View } from "react-native";
import { Sheet, useLanguage } from "../../ui/index.ts";
import { useAccountScreenProduct } from "../account/product.ts";

export function NameForm({ submit, onSaved }: { submit: string; onSaved: () => void }) {
  const { t } = useLanguage();
  return (
    <SharedNameForm
      product={useAccountScreenProduct()}
      session={useSession().data}
      changeName={useChangeName()}
      detail={t("displayName.detail")}
      submit={submit}
      onSaved={onSaved}
    />
  );
}

export function NameSheet({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Sheet open={open} title={t("displayName.title")} closeLabel={t("app.close")} onClose={onClose}>
      <View className="px-2">
        {open ? <NameForm submit={t("sharing.nameContinue")} onSaved={onSaved} /> : null}
      </View>
    </Sheet>
  );
}

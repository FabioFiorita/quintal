import { inTheApp, legalWriter, type LegalDocument } from "@capshug/i18n/legal";
import type { TranslationKey } from "@capshug/i18n";
import type { ReactNode } from "react";
import { View } from "react-native";
import { serverAddress, supportEmail } from "../../addresses.ts";
import { FormScreen, Text, useLanguage } from "../../ui/index.ts";

const write = legalWriter({ email: supportEmail, server: serverAddress });

export function LegalDocumentScreen({
  document,
  after = {},
}: {
  document: LegalDocument;
  after?: Partial<Record<TranslationKey, ReactNode>>;
}) {
  const { t } = useLanguage();
  return (
    <FormScreen>
      <Text variant="quiet">{write(t, document.updated)}</Text>
      <Text>{write(t, document.intro)}</Text>
      {inTheApp(document).map(({ title, paragraphs }) => (
        <View key={title} className="gap-2">
          <Text variant="heading">{write(t, title)}</Text>
          {paragraphs.map((paragraph) => (
            <Text key={paragraph} selectable>
              {write(t, paragraph)}
            </Text>
          ))}
          {after[title]}
        </View>
      ))}
    </FormScreen>
  );
}

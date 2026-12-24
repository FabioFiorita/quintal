import { legalWriter, type LegalDocument } from "@capshug/i18n/legal";
import type { TranslationKey } from "@capshug/i18n";
import type { ReactNode } from "react";
import { View } from "react-native";
import { supportEmail } from "../../addresses.ts";
import { FormScreen, Text, TextLink, useLanguage } from "../../ui/index.ts";

const write = legalWriter({ email: supportEmail });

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
      {document.intro ? <Text>{write(t, document.intro)}</Text> : null}
      {document.sections.map(({ title, services = [], paragraphs }) => (
        <View key={title} className="gap-2">
          <Text variant="heading">{write(t, title)}</Text>
          {services.map(({ name, url, role }) => (
            <View key={name} className="flex-row flex-wrap items-center gap-x-2 py-1">
              <TextLink label={name} url={url} />
              <Text variant="quiet">{write(t, role)}</Text>
            </View>
          ))}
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

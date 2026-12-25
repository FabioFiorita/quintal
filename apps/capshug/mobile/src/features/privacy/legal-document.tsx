import type { LegalKey } from "@capshug/i18n/legal";
import { supportEmail } from "@capshug/i18n/site";
import { legalText, type LegalDocument } from "@quintal/landing/contracts/legal";
import type { ReactNode } from "react";
import { View } from "react-native";
import { FormScreen, Text, TextLink, useLanguage } from "../../ui/index.ts";

export function LegalDocumentScreen({
  document,
  after = {},
}: {
  document: LegalDocument<LegalKey>;
  after?: Partial<Record<LegalKey, ReactNode>>;
}) {
  const { t, locale } = useLanguage();
  const { updated, intro, sections } = legalText(document, {
    locale,
    email: supportEmail,
    translate: (key, values) => t(key, values),
  });
  return (
    <FormScreen>
      <Text variant="quiet">{updated}</Text>
      {intro ? <Text>{intro}</Text> : null}
      {sections.map(({ key, title, services, paragraphs }) => (
        <View key={key} className="gap-2">
          <Text variant="heading">{title}</Text>
          {services.map(({ name, url, role }) => (
            <View key={name} className="flex-row flex-wrap items-center gap-x-2 py-1">
              <TextLink label={name} url={url} />
              <Text variant="quiet">{role}</Text>
            </View>
          ))}
          {paragraphs.map((paragraph) => (
            <Text key={paragraph} selectable>
              {paragraph}
            </Text>
          ))}
          {after[key]}
        </View>
      ))}
    </FormScreen>
  );
}

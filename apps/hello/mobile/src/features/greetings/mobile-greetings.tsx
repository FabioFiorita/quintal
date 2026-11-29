import { HelloClientProvider, useCreateGreeting, useGreetings } from "@hello/client";
import { createGreetingSchema } from "@hello/contracts";
import { createHelloI18n, HelloI18nProvider, useHelloTranslation } from "@hello/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getLocales } from "expo-localization";
import { use, useState } from "react";
import { Button, Card, Field, Heading, Message, Row, Screen } from "../../ui/index.tsx";
import { mobileClient } from "./client.ts";

const language = createHelloI18n(getLocales().map(({ languageTag }) => languageTag));
const portuguese = __DEV__ ? createHelloI18n(["pt-BR"]) : language;

export function MobileGreetings({ scenario }: { scenario?: string }) {
  const i18n = use(scenario === "pt-BR" ? portuguese : language);
  const [client] = useState(() => mobileClient(scenario));
  const [queries] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  return (
    <HelloI18nProvider i18n={i18n}>
      <HelloClientProvider client={client}>
        <QueryClientProvider client={queries}>
          <Greetings />
        </QueryClientProvider>
      </HelloClientProvider>
    </HelloI18nProvider>
  );
}

function Greetings() {
  const t = useHelloTranslation();
  const greetings = useGreetings();
  const creation = useCreateGreeting();
  const [name, setName] = useState("");
  const [invalid, setInvalid] = useState(false);

  function submit() {
    if (creation.isPending) return;
    const parsed = createGreetingSchema.safeParse({ name });
    setInvalid(!parsed.success);
    if (parsed.success) creation.mutate(parsed.data, { onSuccess: () => setName("") });
  }

  return (
    <Screen>
      <Heading primary>{t("greetings.title")}</Heading>
      <Card>
        <Field
          label={t("greetings.name")}
          error={invalid ? t("greetings.invalidName") : undefined}
          value={name}
          submit={submit}
          onChange={(value) => {
            setName(value);
            setInvalid(false);
          }}
        />
        <Button
          label={t(creation.isPending ? "greetings.adding" : "greetings.add")}
          busy={creation.isPending}
          onPress={submit}
        />
        {creation.isError && <Message kind="error">{t("greetings.addFailure")}</Message>}
      </Card>
      <Heading>{t("greetings.recent")}</Heading>
      {greetings.isPending || (greetings.isFetching && greetings.isError) ? (
        <Message kind="loading">{t("greetings.loading")}</Message>
      ) : greetings.isError ? (
        <Message
          kind="error"
          action={
            <Button
              secondary
              label={t("greetings.retry")}
              onPress={() => void greetings.refetch()}
            />
          }
        >
          {t("greetings.loadFailure")}
        </Message>
      ) : greetings.data.length > 0 ? (
        greetings.data.map(({ id, name }) => <Row key={id}>{t("greetings.message", { name })}</Row>)
      ) : (
        <Message kind="empty">{t("greetings.empty")}</Message>
      )}
    </Screen>
  );
}

import { usePorcelainClient } from "@porcelain/client";
import { languageChoices } from "@porcelain/i18n";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { showPretendPush } from "../../integrations/notifications/expo.ts";
import { changesOrder, changeLook, look, onboarding } from "../../kept.ts";
import { server } from "../../server.ts";
import { startingPoints } from "../../starting-points.ts";
import { useLanguage, useWhileMounted, useWideScreen } from "../../ui/index.ts";
import { themes } from "@porcelain/contracts";
import { NothingHere } from "../loaded.tsx";
import { openWorld, underneath } from "./world.ts";

const points: Readonly<Record<string, (typeof startingPoints)[keyof typeof startingPoints]>> =
  startingPoints;

export function StartScreen() {
  return __DEV__ ? <Start /> : <Redirect href="/" />;
}

function Start() {
  const router = useRouter();
  const beside = useWideScreen();
  const client = usePorcelainClient();
  const queries = useQueryClient();
  const { t } = useLanguage();
  const { name, language, theme } = useLocalSearchParams<{
    name: string;
    language?: string;
    theme?: string;
  }>();
  const start = useMutation({
    mutationFn: async () => {
      const point = points[name];
      if (!point) throw new Error(`There is no starting point ${name}.`);
      await look.saved();
      await onboarding.forget();
      await changeLook({
        ...find(languageChoices, language, "language"),
        ...find(themes, theme, "theme"),
      });
      const world = await openWorld({ address: server.address, client, queries });
      return point.open({
        ...world,
        organize: changesOrder.save,
        notify: (topic) =>
          showPretendPush(t("push.ready"), { kind: "ready", topicId: world.topics[topic] }),
      });
    },
    onSuccess: (link) => {
      const [first, ...rest] = underneath(link, beside);
      router.dismissTo(first);
      for (const next of rest) router.navigate(next);
      console.info(`STARTING_POINT ${name}`);
    },
  });
  useWhileMounted(() => {
    start.mutate();
    return () => undefined;
  });
  return start.isError ? <NothingHere title={name} hint={start.error.message} /> : null;
}

const find = <Value extends string, Key extends string>(
  known: readonly Value[],
  asked: string | undefined,
  key: Key,
) => {
  const value = known.find((one) => one === asked);
  return value ? ({ [key]: value } as Record<Key, Value>) : {};
};

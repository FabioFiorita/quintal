import { useMutation } from "@tanstack/react-query";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { changesOrder, languages, changeLook, look, supportingFiles } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import { forgetMachine } from "../../machine.ts";
import { startingPoints } from "../../starting-points.ts";
import { Quiet, useWhileMounted } from "../../ui/index.ts";
import { themes } from "@porcelain/contracts";
import { openWorld, underneath } from "./world.ts";

const points: Readonly<Record<string, (typeof startingPoints)[keyof typeof startingPoints]>> =
  startingPoints;

export function StartScreen() {
  return __DEV__ ? <Start /> : <Redirect href="/" />;
}

function Start() {
  const { t } = useLanguage();
  const router = useRouter();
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
      await changeLook({
        ...find(languages, language, "language"),
        ...find(themes, theme, "theme"),
      });
      return point.open({
        ...(await openWorld()),
        forget: forgetMachine,
        organize: async (order, supporting = "hidden") => {
          await supportingFiles.save(supporting);
          await changesOrder.save(order);
        },
      });
    },
    onSuccess: (link) => {
      const [first, ...rest] = underneath(link);
      router.dismissTo(first);
      for (const next of rest) router.navigate(next);
    },
  });
  useWhileMounted(() => {
    start.mutate();
    return () => undefined;
  });
  return start.isError ? (
    <Quiet title={name} body={start.error.message} />
  ) : (
    <Quiet title={t("phone.loading")} />
  );
}

const find = <Value extends string, Key extends string>(
  known: readonly Value[],
  asked: string | undefined,
  key: Key,
) => {
  const value = known.find((one) => one === asked);
  return value ? ({ [key]: value } as Record<Key, Value>) : {};
};

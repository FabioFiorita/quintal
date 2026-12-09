import { ActionRow, Choice, Row, Rows } from "@quintal/ui/mobile";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import type { ComponentType } from "react";
import { DevSettings, View } from "react-native";
import type { ImportOnDevice } from "../client/device.ts";
import { importQueryKey } from "./use-import-offer.ts";
import { fromThisPhone, type DevelopmentOldAppData } from "../device/local.ts";

export interface ImportDevTools {
  readonly Section: ComponentType;
}

export function createImportDevTools<Phone extends string>({
  oldAppData,
  labels,
  failNextImport,
  device,
  useAccountId,
}: {
  oldAppData: DevelopmentOldAppData<Phone>;
  labels: Readonly<Record<Phone, string>>;
  failNextImport: () => void;
  device: ImportOnDevice;
  useAccountId: () => string | undefined;
}): ImportDevTools {
  const options: { value: Phone | typeof fromThisPhone; label: string }[] = [
    { value: fromThisPhone, label: "This phone" },
    ...(Object.entries(labels) as [Phone, string][]).map(([value, label]) => ({ value, label })),
  ];
  function ImportDevToolsSection() {
    const queryClient = useQueryClient();
    const router = useRouter();
    const accountId = useAccountId();
    const forgetHere = async () => {
      if (accountId) await device.forget(accountId);
    };
    const choice = useQuery({
      queryKey: ["quintal", "import", "development-choice"],
      queryFn: () => oldAppData.choice(),
      networkMode: "always",
    });
    const choose = useMutation({
      networkMode: "always",
      mutationFn: async (next: Phone | typeof fromThisPhone) => {
        await forgetHere();
        await oldAppData.choose(next);
      },
      onSuccess: () => DevSettings.reload(),
    });
    const forget = useMutation({
      networkMode: "always",
      mutationFn: forgetHere,
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: importQueryKey });
        router.navigate("/import");
      },
    });
    return (
      <Rows title="Old app data">
        {choice.data === undefined ? null : (
          <Row>
            <View className="flex-1 py-2">
              <Choice
                label="On this phone"
                options={options}
                value={choice.data}
                onChange={(next) => choose.mutate(next)}
              />
            </View>
          </Row>
        )}
        <ActionRow label="Fail the next import" onPress={failNextImport} />
        <ActionRow
          label="Forget this phone's answer"
          onPress={() => forget.mutate()}
          disabled={accountId === undefined}
          loading={forget.isPending}
        />
      </Rows>
    );
  }
  return { Section: ImportDevToolsSection };
}

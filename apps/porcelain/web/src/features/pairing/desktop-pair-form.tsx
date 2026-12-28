import type { ConnectAnswer, DesktopBridge } from "@porcelain/contracts";
import { machineAddress, readLink } from "@porcelain/contracts/rules";
import { useForm } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useIntroduced } from "@/features/welcome/introduced.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { TextField } from "@/ui/fields.tsx";
import { LaptopIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { Way } from "@/ui/way.tsx";
import { PairSteps } from "./pair-steps.tsx";

const problems = {
  refused: "pair.refused",
  unreachable: "unreachable.title",
} as const;

export function DesktopPairForm({
  desktop,
  onConnected,
}: {
  desktop: DesktopBridge;
  onConnected: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const queries = useQueryClient();
  const [, setIntroduced] = useIntroduced();
  const [asksWhere, setAsksWhere] = useState(false);
  const [answer, setAnswer] = useState<ConnectAnswer>();
  const form = useForm({
    defaultValues: { pasted: "", written: "" },
    onSubmit: async ({ value, formApi }) => {
      const machine = pastedMachine(value);
      if (!machine) return setAsksWhere(true);
      const next = await desktop.connect(machine).catch(() => "refused" as const);
      setAnswer(next);
      if (next === "unreachable") return;
      formApi.setFieldValue("pasted", "");
      if (next === "refused") return;
      setIntroduced("yes");
      onConnected?.();
      await queries.resetQueries();
    },
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-6"
    >
      <PairSteps>
        <form.Field name="pasted">
          {(field) => (
            <TextField
              label={t("pair.paste")}
              placeholder={t("pair.example")}
              type="code"
              autoComplete="off"
              focusOnMount
              value={field.state.value}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
        {asksWhere ? (
          <form.Field name="written">
            {(field) => (
              <TextField
                label={t("pair.address")}
                description={t("pair.address.missing")}
                type="code"
                autoComplete="off"
                focusOnMount
                value={field.state.value}
                onChange={field.handleChange}
              />
            )}
          </form.Field>
        ) : null}
        {answer && answer !== "connected" ? <Notice>{t(problems[answer])}</Notice> : null}
        <form.Subscribe selector={({ values, isSubmitting }) => ({ values, isSubmitting })}>
          {({ values, isSubmitting }) => (
            <Button
              type="submit"
              variant="default"
              disabled={values.pasted.trim() === "" || (asksWhere && !pastedMachine(values))}
              loading={isSubmitting}
              className="mt-1 h-9"
            >
              {t("pair.connect")}
            </Button>
          )}
        </form.Subscribe>
      </PairSteps>
      <Way
        link={<Link to="/settings" />}
        icon={<LaptopIcon aria-hidden="true" />}
        title={t("local.here.link")}
        body={t("local.here")}
      />
    </form>
  );
}

function pastedMachine({ pasted, written }: { pasted: string; written: string }) {
  const { address = machineAddress(written), token } = readLink(pasted);
  return address && token ? { address, token } : undefined;
}

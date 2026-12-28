import { refusedWith, useConnect } from "@porcelain/client";
import { readLink } from "@porcelain/contracts/rules";
import { useForm } from "@tanstack/react-form";
import { keepToken, usesCookie } from "@/connection.ts";
import { desktop } from "@/desktop.ts";
import { Failure } from "@/features/loaded.tsx";
import { useIntroduced } from "@/features/welcome/introduced.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { TextField } from "@/ui/fields.tsx";
import { Notice } from "@/ui/notice.tsx";
import { DesktopPairForm } from "./desktop-pair-form.tsx";
import { PairSteps } from "./pair-steps.tsx";

interface Pairing {
  linkRefused?: boolean;
  onConnected?: () => void;
}

export const PairForm = (pairing: Pairing) =>
  desktop ? (
    <DesktopPairForm desktop={desktop} onConnected={pairing.onConnected} />
  ) : (
    <BrowserPairForm {...pairing} />
  );

function BrowserPairForm({ linkRefused, onConnected }: Pairing) {
  const { t } = useLanguage();
  const connect = useConnect();
  const [, setIntroduced] = useIntroduced();
  const form = useForm({
    defaultValues: { token: "" },
    onSubmit: ({ value }) => {
      const { token } = readLink(value.token);
      connect.mutate(token, {
        onSuccess: () => {
          setIntroduced("yes");
          onConnected?.();
          if (usesCookie) return;
          keepToken(token);
          window.location.reload();
        },
      });
    },
  });
  const refused = linkRefused || refusedWith(connect.error, "not_connected");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <PairSteps>
        <form.Field name="token">
          {(field) => (
            <>
              <TextField
                label={t("pair.paste")}
                description={t("pair.open")}
                placeholder={t("pair.example")}
                type="code"
                autoComplete="off"
                focusOnMount
                value={field.state.value}
                onChange={field.handleChange}
              />
              {refused || connect.isError ? (
                <Notice>{refused ? t("pair.refused") : <Failure error={connect.error} />}</Notice>
              ) : null}
              <Button
                type="submit"
                variant="default"
                disabled={field.state.value.trim() === ""}
                loading={connect.isPending}
                className="mt-1 h-9"
              >
                {t("pair.connect")}
              </Button>
            </>
          )}
        </form.Field>
      </PairSteps>
    </form>
  );
}

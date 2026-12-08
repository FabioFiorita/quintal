import { Apple } from "@quintal/ui/shadcn/apple";
import { Button } from "@quintal/ui/shadcn/button";
import { Google } from "@quintal/ui/shadcn/google";
import { Separator } from "@quintal/ui/shadcn/separator";
import { BusyLabel } from "@quintal/ui/web";
import { useState } from "react";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { SocialProvider, SocialSignInLink } from "../contracts/schemas.ts";
import { useOnPageRestored } from "../ui/hooks/use-on-page-restored.ts";
import { FormProblem } from "./problem.tsx";
import type { WebAccountScreenProduct } from "./wording.ts";

export type BrowserSignInOutcome = "signed_in" | "failed" | "cancelled";

export interface BrowserSignIn {
  start: (provider: SocialProvider) => Promise<BrowserSignInOutcome>;
  cancel: () => void;
}

export type SocialSignIn = {
  providers: readonly SocialProvider[];
  returnTo: string;
  returnOnFailure?: string;
  open: (url: string) => void;
} & (
  | { link: AccountMutation<SocialSignInLink, string>; inBrowser?: undefined }
  | { inBrowser: BrowserSignIn; link?: undefined }
);

const socialLabels = {
  apple: "signIn.withApple",
  google: "signIn.withGoogle",
} as const satisfies Record<SocialProvider, string>;

export interface ProviderSignIn {
  readonly working: SocialProvider | undefined;
  readonly inBrowser: boolean;
  readonly problem: string | undefined;
  readonly start: (provider: SocialProvider) => void;
}

export function useProviderSignIn(
  social: SocialSignIn | undefined,
  product: WebAccountScreenProduct,
  onStart?: (provider: SocialProvider) => void,
): ProviderSignIn {
  const t = wordsFor(product);
  const [problem, setProblem] = useState<string>();
  const [working, setWorking] = useState<SocialProvider>();
  const [inBrowser, setInBrowser] = useState(false);
  useOnPageRestored(() => setWorking(undefined));

  function fail(message: string) {
    setWorking(undefined);
    setProblem(message);
  }

  function continueInBrowser(
    social: SocialSignIn,
    browser: BrowserSignIn,
    provider: SocialProvider,
  ) {
    setInBrowser(true);
    void browser.start(provider).then(
      (outcome) => {
        setInBrowser(false);
        if (outcome === "signed_in") social.open(social.returnTo);
        else if (outcome === "failed") fail(t("signIn.inBrowserFailed"));
        else setWorking(undefined);
      },
      () => {
        setInBrowser(false);
        fail(t("signIn.inBrowserFailed"));
      },
    );
  }

  function start(provider: SocialProvider) {
    if (!social || working !== undefined) return;
    setProblem(undefined);
    setWorking(provider);
    onStart?.(provider);
    if (social.inBrowser) {
      continueInBrowser(social, social.inBrowser, provider);
      return;
    }
    social.link.mutate(
      { provider, returnTo: social.returnTo, returnOnFailure: social.returnOnFailure },
      {
        onSuccess: (url) => social.open(url),
        onError: (error) => fail(product.failure(error).message),
      },
    );
  }

  return { working, inBrowser, problem, start };
}

export function SocialButtons({
  social,
  product,
  signIn,
  busy,
}: {
  social: SocialSignIn;
  product: WebAccountScreenProduct;
  signIn: ProviderSignIn;
  busy: boolean;
}) {
  const t = wordsFor(product);

  if (social.providers.length === 0) return null;
  return (
    <>
      <div className="grid gap-2">
        {signIn.inBrowser && social.inBrowser ? (
          <>
            <p role="status" className="text-center text-sm text-muted-foreground">
              {t("signIn.inBrowser")}
            </p>
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={() => social.inBrowser?.cancel()}
            >
              {t("signIn.inBrowserCancel")}
            </Button>
          </>
        ) : (
          social.providers.map((provider) => {
            const working = signIn.working === provider;
            const button = {
              type: "button",
              size: "lg",
              disabled: busy,
              "aria-busy": working || undefined,
              onClick: () => signIn.start(provider),
            } as const;
            return provider === "apple" ? (
              <Button
                key={provider}
                {...button}
                className="bg-foreground text-background hover:bg-foreground/85"
              >
                <BusyLabel busy={working}>
                  <Apple aria-hidden fill="currentColor" />
                  {t(socialLabels[provider])}
                </BusyLabel>
              </Button>
            ) : (
              <Button key={provider} {...button} variant="outline">
                <BusyLabel busy={working}>
                  <Google aria-hidden />
                  {t(socialLabels[provider])}
                </BusyLabel>
              </Button>
            );
          })
        )}
        <FormProblem message={signIn.problem} />
      </div>
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Separator className="flex-1" />
        {t("signIn.or")}
        <Separator className="flex-1" />
      </div>
    </>
  );
}

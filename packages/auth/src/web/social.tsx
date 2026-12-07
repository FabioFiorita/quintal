import { Apple } from "@quintal/ui/shadcn/apple";
import { Button } from "@quintal/ui/shadcn/button";
import { Google } from "@quintal/ui/shadcn/google";
import { Separator } from "@quintal/ui/shadcn/separator";
import { useState } from "react";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { SocialProvider, SocialSignInLink } from "../contracts/schemas.ts";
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

export function SocialButtons({
  social,
  product,
  disabled,
  onStart,
}: {
  social: SocialSignIn;
  product: WebAccountScreenProduct;
  disabled: boolean;
  onStart?: (provider: SocialProvider) => void;
}) {
  const t = wordsFor(product);
  const [problem, setProblem] = useState<string>();
  const [waiting, setWaiting] = useState(false);
  const busy = disabled || waiting || (social.link?.isPending ?? false);

  function continueInBrowser(inBrowser: BrowserSignIn, provider: SocialProvider) {
    setWaiting(true);
    void inBrowser.start(provider).then(
      (outcome) => {
        setWaiting(false);
        if (outcome === "signed_in") social.open(social.returnTo);
        if (outcome === "failed") setProblem(t("signIn.inBrowserFailed"));
      },
      () => {
        setWaiting(false);
        setProblem(t("signIn.inBrowserFailed"));
      },
    );
  }

  function continueWith(provider: SocialProvider) {
    if (busy) return;
    setProblem(undefined);
    onStart?.(provider);
    if (social.inBrowser) {
      continueInBrowser(social.inBrowser, provider);
      return;
    }
    social.link.mutate(
      { provider, returnTo: social.returnTo, returnOnFailure: social.returnOnFailure },
      {
        onSuccess: (url) => social.open(url),
        onError: (error) => setProblem(product.failure(error).message),
      },
    );
  }

  if (social.providers.length === 0) return null;
  return (
    <>
      <div className="grid gap-2">
        {waiting && social.inBrowser ? (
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
            const button = {
              type: "button",
              size: "lg",
              disabled: busy,
              onClick: () => continueWith(provider),
            } as const;
            return provider === "apple" ? (
              <Button
                key={provider}
                {...button}
                className="bg-foreground text-background hover:bg-foreground/85"
              >
                <Apple aria-hidden fill="currentColor" />
                {t(socialLabels[provider])}
              </Button>
            ) : (
              <Button key={provider} {...button} variant="outline">
                <Google aria-hidden />
                {t(socialLabels[provider])}
              </Button>
            );
          })
        )}
        <FormProblem message={problem} />
      </div>
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Separator className="flex-1" />
        {t("signIn.or")}
        <Separator className="flex-1" />
      </div>
    </>
  );
}

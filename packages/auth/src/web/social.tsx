import { Button } from "@quintal/ui/shadcn/button";
import { useState } from "react";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { SocialProvider, SocialSignInLink } from "../contracts/schemas.ts";
import { FormProblem } from "./problem.tsx";
import type { WebAccountScreenProduct } from "./wording.ts";

export interface SocialSignIn {
  providers: readonly SocialProvider[];
  returnTo: string;
  returnOnFailure?: string;
  link: AccountMutation<SocialSignInLink, string>;
  open: (url: string) => void;
}

const socialLabels = {
  apple: "signIn.withApple",
  google: "signIn.withGoogle",
} as const satisfies Record<SocialProvider, string>;

export function SocialButtons({
  social,
  product,
  disabled,
}: {
  social: SocialSignIn;
  product: WebAccountScreenProduct;
  disabled: boolean;
}) {
  const t = wordsFor(product);
  const [problem, setProblem] = useState<string>();

  function continueWith(provider: SocialProvider) {
    if (disabled || social.link.isPending) return;
    setProblem(undefined);
    social.link.mutate(
      { provider, returnTo: social.returnTo, returnOnFailure: social.returnOnFailure },
      {
        onSuccess: (url) => social.open(url),
        onError: (error) => setProblem(product.failure(error).message),
      },
    );
  }

  return (
    <div className="grid gap-2">
      {social.providers.map((provider) => (
        <Button
          key={provider}
          type="button"
          variant="outline"
          size="lg"
          disabled={disabled || social.link.isPending}
          onClick={() => continueWith(provider)}
        >
          {t(socialLabels[provider])}
        </Button>
      ))}
      <FormProblem message={problem} />
    </div>
  );
}

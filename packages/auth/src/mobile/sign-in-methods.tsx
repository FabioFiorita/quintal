import {
  ActionRow,
  AppleLogo,
  Button,
  GoogleLogo,
  InfoRow,
  LinkRow,
  Rows,
  Text,
} from "@quintal/ui/mobile";
import { useState, type ReactNode } from "react";
import { Alert, View } from "react-native";
import { accountFailure } from "../client/account-failure.ts";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import {
  isAppleRelayEmail,
  socialProviders,
  type IdTokenSignIn,
  type RequestPasswordReset,
  type SignInMethod,
  type SocialProvider,
} from "../contracts/schemas.ts";
import type { NativeSignIn } from "../native-sign-in/native-sign-in.ts";
import type { AccountScreenProduct } from "./wording.ts";
import { nativeSignInProblem } from "./native-problem.ts";

export interface AccountSignInMethods {
  methods: readonly SignInMethod[] | undefined;
  nativeSignIn: NativeSignIn;
  add: AccountMutation<IdTokenSignIn, SignInMethod[]>;
  addPassword: AccountMutation<RequestPasswordReset>;
}

const names = {
  apple: "signInMethods.apple",
  google: "signInMethods.google",
} as const satisfies Record<SocialProvider, string>;

const connectLabels = {
  apple: "signInMethods.connectApple",
  google: "signInMethods.connectGoogle",
} as const satisfies Record<SocialProvider, string>;

const inUse = {
  apple: "signInMethods.inUseApple",
  google: "signInMethods.inUseGoogle",
} as const satisfies Record<SocialProvider, string>;

const logoSize = 28;

const logos = {
  apple: () => <AppleLogo size={logoSize} colorClassName="accent-foreground" />,
  google: () => <GoogleLogo size={logoSize} />,
} as const satisfies Record<SocialProvider, () => ReactNode>;

export function useCreatePassword({
  product,
  email,
  addPassword,
}: {
  product: AccountScreenProduct;
  email: string;
  addPassword: AccountMutation<RequestPasswordReset>;
}) {
  const t = wordsFor(product);
  const hidden = isAppleRelayEmail(email);
  const [problem, setProblem] = useState<string>();

  function confirm() {
    Alert.alert(
      t("signInMethods.passwordConfirm"),
      t(hidden ? "signInMethods.passwordDetailApple" : "signInMethods.passwordDetail", { email }),
      [
        { text: t("account.cancel"), style: "cancel" },
        {
          text: t("signInMethods.passwordSend"),
          onPress: () => {
            setProblem(undefined);
            addPassword.mutate(
              { email },
              { onError: (error) => setProblem(product.problem(error)) },
            );
          },
        },
      ],
    );
  }

  return {
    confirm,
    sent: addPassword.isSuccess,
    sentText: t(hidden ? "signInMethods.passwordSentApple" : "signInMethods.passwordSent", {
      email,
    }),
    problem,
  };
}

function ProviderCard({
  provider,
  product,
  connected,
  disabled,
  loading,
  onConnect,
}: {
  provider: SocialProvider;
  product: AccountScreenProduct;
  connected: boolean;
  disabled: boolean;
  loading: boolean;
  onConnect: () => void;
}) {
  const t = wordsFor(product);
  return (
    <View className="flex-1 items-center gap-3 rounded-2xl border border-border bg-card px-3 py-4">
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {logos[provider]()}
      </View>
      <Text variant="label">{t(names[provider])}</Text>
      {connected ? (
        <View className="min-h-9 justify-center rounded-4xl bg-muted px-4">
          <Text variant="quiet">{t("signInMethods.connected")}</Text>
        </View>
      ) : (
        <Button
          kind="secondary"
          size="compact"
          label={t("signInMethods.connect")}
          accessibilityLabel={t(connectLabels[provider])}
          disabled={disabled}
          loading={loading}
          onPress={onConnect}
        />
      )}
    </View>
  );
}

export function SignInMethodsSection({
  product,
  email,
  signInMethods: { methods, nativeSignIn, add, addPassword },
  onChangePassword,
}: {
  product: AccountScreenProduct;
  email: string;
  signInMethods: AccountSignInMethods;
  onChangePassword: () => void;
}) {
  const t = wordsFor(product);
  const createPassword = useCreatePassword({ product, email, addPassword });
  const [problem, setProblem] = useState<string>();
  const [asking, setAsking] = useState(false);
  const [connecting, setConnecting] = useState<SocialProvider>();
  if (methods === undefined) return null;
  const busy = asking || add.isPending || addPassword.isPending;
  const cards = socialProviders.filter(
    (provider) => methods.includes(provider) || nativeSignIn.providers.includes(provider),
  );

  async function connect(provider: SocialProvider) {
    if (busy) return;
    setProblem(undefined);
    setConnecting(provider);
    setAsking(true);
    const credential = await nativeSignIn
      .credential(provider)
      .catch((error: unknown) => {
        setProblem(nativeSignInProblem(product, error));
        return null;
      })
      .finally(() => setAsking(false));
    if (!credential) return;
    add.mutate(
      { provider, ...credential },
      {
        onError: (error) => {
          setProblem(
            accountFailure(error) === "sign_in_method_taken"
              ? t(inUse[provider])
              : product.problem(error),
          );
        },
      },
    );
  }

  const shown = problem ?? createPassword.problem;
  return (
    <View className="gap-2">
      <View className="px-3">
        <Text variant="section">{t("signInMethods.title")}</Text>
      </View>
      {cards.length > 0 ? (
        <View className="flex-row gap-3">
          {cards.map((provider) => (
            <ProviderCard
              key={provider}
              provider={provider}
              product={product}
              connected={methods.includes(provider)}
              disabled={busy}
              loading={(asking || add.isPending) && connecting === provider}
              onConnect={() => void connect(provider)}
            />
          ))}
        </View>
      ) : null}
      <Rows>
        {methods.includes("password") ? (
          <LinkRow label={t("changePassword.title")} onPress={onChangePassword} />
        ) : createPassword.sent ? (
          <InfoRow label={t("signInMethods.password")} detail={createPassword.sentText} />
        ) : (
          <ActionRow
            label={t("signInMethods.addPassword")}
            onPress={createPassword.confirm}
            disabled={asking || add.isPending}
            loading={addPassword.isPending}
          />
        )}
      </Rows>
      {shown ? <Text variant="error">{shown}</Text> : null}
    </View>
  );
}

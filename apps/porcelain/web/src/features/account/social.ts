import { porcelain } from "@porcelain/client";
import { offersSocialSignIn } from "@porcelain/contracts";
import { webSocialSignIn } from "@quintal/web";
import { useRouteContext } from "@tanstack/react-router";

export const { useSocialSignIn, useAddSocial } = webSocialSignIn({
  account: porcelain,
  offered: offersSocialSignIn,
  useWay: () => useRouteContext({ from: "__root__" }),
});

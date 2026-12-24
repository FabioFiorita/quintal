import { VerifyEmailScreen as SharedVerifyEmailScreen } from "@quintal/auth/web";
import { useResendVerification, useSession, useSignOut } from "@tastik/client";
import { getRouteApi, Navigate, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AppPage } from "../../app-page.tsx";
import { invitedWelcome } from "../../invited.ts";
import { useAccountPages } from "../sign-in/pages.tsx";

const route = getRouteApi("/verify-email");

export function VerifyEmailScreen() {
  const { next } = route.useSearch();
  const navigate = useNavigate();
  const { product } = useAccountPages();
  const session = useSession();
  const resendVerification = useResendVerification();
  const signOut = useSignOut();
  if (session.data?.account.emailVerified) return <Navigate to="/" href={next} replace />;
  return (
    <SharedVerifyEmailScreen
      pages={{ product, Page: GatePage }}
      session={session}
      resendVerification={resendVerification}
      signOut={signOut}
      onSignedOut={() =>
        void navigate({ to: "/welcome", search: next === invitedWelcome ? { invited: 1 } : {} })
      }
    />
  );
}

function GatePage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <AppPage title={title} hideAccount hideReadOnlyNote>
      {children}
    </AppPage>
  );
}

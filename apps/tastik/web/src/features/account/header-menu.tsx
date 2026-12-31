import { useNavigate } from "@tanstack/react-router";
import { AccountMenu } from "./account.tsx";

export function HeaderAccountMenu() {
  const navigate = useNavigate();
  return <AccountMenu onAccount={() => void navigate({ to: "/account" })} />;
}

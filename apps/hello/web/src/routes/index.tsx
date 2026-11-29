import { createFileRoute } from "@tanstack/react-router";
import { GreetingsScreen } from "../features/greetings/screen.tsx";

export const Route = createFileRoute("/")({ component: GreetingsScreen });

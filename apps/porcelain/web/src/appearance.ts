import { themes, type Theme } from "@porcelain/contracts";
import { useSyncExternalStore } from "react";
import "./desktop.ts";

const key = "porcelain.appearance";
const system = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

function chosen(): Theme {
  const kept = window.localStorage.getItem(key);
  return themes.find((theme) => theme === kept) ?? "system";
}

const isDark = () => (chosen() === "system" ? system.matches : chosen() === "dark");

function paint() {
  document.documentElement.classList.toggle("dark", isDark());
  for (const listener of listeners) listener();
}

export function startAppearance() {
  const { classList } = document.documentElement;
  classList.toggle("titlebar-inset", window.porcelainTitleBar === "inset");
  paint();
  system.addEventListener("change", paint);
  window.addEventListener("storage", paint);
}

export function chooseAppearance(appearance: Theme) {
  window.localStorage.setItem(key, appearance);
  paint();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useAppearance() {
  return {
    appearance: useSyncExternalStore(subscribe, chosen),
    dark: useSyncExternalStore(subscribe, isDark),
  };
}

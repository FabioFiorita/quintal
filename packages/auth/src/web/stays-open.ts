import { createContext, type RefObject } from "react";

export const StaysOpen = createContext<RefObject<HTMLUListElement | null> | null>(null);

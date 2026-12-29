import { useMediaQuery } from "@quintal/ui/web";
import { createContext } from "react";

export const Covered = createContext(false);

export const useWide = () => useMediaQuery("(min-width: 900px)");

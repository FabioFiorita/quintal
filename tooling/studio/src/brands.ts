import figtree from "@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2";
import outfit from "@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2";
import { loadFont } from "@remotion/fonts";
import capshugIcon from "../../../apps/capshug/mobile/assets/icon.png";
import tastikIcon from "../../../apps/tastik/mobile/assets/icon.png";

export const brands = {
  tastik: {
    name: "Tastik",
    handle: "tastik.br",
    icon: tastikIcon,
    font: "Figtree",
    colors: {
      background: "#f4efe6",
      ink: "#24221e",
      quiet: "#75695c",
      accent: "#bb4d00",
      highlight: "#b7791f",
    },
  },
  capshug: {
    name: "Capshug",
    handle: "capshug.br",
    icon: capshugIcon,
    font: "Outfit",
    colors: {
      background: "#fbf8ff",
      ink: "#1d1533",
      quiet: "#6b6385",
      accent: "#6d3be6",
      highlight: "#ff6f61",
    },
  },
} as const;

void loadFont({ family: brands.tastik.font, url: figtree, weight: "300 900" });
void loadFont({ family: brands.capshug.font, url: outfit, weight: "100 900" });

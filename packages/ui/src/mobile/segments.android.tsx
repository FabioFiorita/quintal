import { Choice } from "./choice.tsx";
import type { PickProps } from "./choice.types.ts";

export function Segments<Value extends string>(pick: PickProps<Value>) {
  return <Choice fill {...pick} />;
}

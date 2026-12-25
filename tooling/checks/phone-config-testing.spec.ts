import { expect, test } from "vitest";
import { actionsInWidget } from "./phone-config-testing.ts";

test("names an action that opens the app or that Siri offers, unless the widget lacks it", () => {
  const actions = `struct OpenListIntent: OpenIntent {
}
struct AddItemIntent: AppIntent {
}`;
  const quickAdd = "struct OpenQuickAddIntent: AppIntent {\n}";
  expect(actionsInWidget(`${actions}\n${quickAdd}`, ["AddItemIntent"])).toEqual([
    "OpenListIntent",
    "AddItemIntent",
  ]);
  const guarded = `#if canImport(ExpoModulesCore) || CHECK_APP_SWIFT\n${actions}\n#endif\n${quickAdd}`;
  expect(actionsInWidget(guarded, ["AddItemIntent"])).toEqual([]);
});

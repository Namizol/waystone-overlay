import { expect, it } from "vitest";
import { applyChanges } from "@/web/settings/apply-changes";

const base = {
  fontSize: 16,
  commands: [{ text: "/hideout" }],
  widgets: [
    { wmId: 1, anchor: { x: 5, y: 5 }, key: "A" },
    { wmId: 2, notes: ["a"] },
  ],
};
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));

it("keeps changes made by the overlay", () => {
  const edited = copy(base);
  edited.fontSize = 20;
  edited.widgets[0].key = "B";
  const current = copy(base);
  current.widgets[0].anchor!.x = 40;
  current.widgets[1].notes!.push("b");
  current.widgets.push({ wmId: 3, notes: [] });

  expect(applyChanges(base, edited, current)).toEqual({
    fontSize: 20,
    commands: base.commands,
    widgets: [
      { wmId: 1, anchor: { x: 40, y: 5 }, key: "B" },
      { wmId: 2, notes: ["a", "b"] },
      { wmId: 3, notes: [] },
    ],
  });
});

it("replaces lists and removes keys", () => {
  const edited: Partial<typeof base> = copy(base);
  edited.commands = [];
  delete edited.fontSize;
  expect(applyChanges(base, edited, copy(base))).toEqual({
    commands: [],
    widgets: base.widgets,
  });
});

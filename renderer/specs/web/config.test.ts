import { describe, expect, it, vi } from "vitest";

// setup file replaces this module, here we need the real one
vi.unmock("@/web/Config");
vi.mock("@/web/overlay/widget-registry.js", () => {
  const create = (type: string) => ({
    widget: {
      type,
      instances: "single",
      initInstance: () => ({ wmId: 0, wmType: type }),
    },
  });
  return {
    registry: {
      widgets: [
        "menu",
        "trade-helper",
        "session-tracker",
        "cheat-sheets",
        "radial-menu",
      ].map(create),
    },
  };
});

describe("addMissingWidgets", () => {
  it("adds new widgets once, and keeps the existing ones", async () => {
    const { addMissingWidgets, defaultConfig } =
      await vi.importActual<typeof import("@/web/Config")>("@/web/Config");
    const config = defaultConfig();
    const tradeHelper = { wmId: 7, wmType: "trade-helper", playSound: false };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    config.widgets = [{ wmId: 3, wmType: "menu" }, tradeHelper] as any;

    addMissingWidgets(config);
    addMissingWidgets(config);

    expect(config.widgets.map((w) => [w.wmId, w.wmType])).toEqual([
      [3, "menu"],
      [7, "trade-helper"],
      [8, "session-tracker"],
      [9, "cheat-sheets"],
      [10, "radial-menu"],
    ]);
    expect(config.widgets[1]).toBe(tradeHelper);
  });
});

import { describe, expect, it } from "vite-plus/test";
import { FileText } from "lucide-react";
import { usePluginManagerStore } from "./pluginManager";
import type { T3Plugin } from "./types";

describe("PluginManager hot-plug lifecycle", () => {
  it("activates, registers slots and right-panel surfaces, and cleans up on disable", () => {
    let cleanupCalls = 0;
    const DummyComp = () => null;
    const plugin: T3Plugin = {
      id: "test-hot-plug",
      name: "Test Plugin",
      description: "Verifies runtime hot-plug",
      version: "0.1.0",
      defaultEnabled: true,
      activate: (api) => {
        api.registerSlot("workspace.top", DummyComp, { id: "top-bar", order: 10 });
        api.registerRightPanelSurface({
          id: "panel",
          label: "Test Panel",
          icon: FileText,
          render: DummyComp,
        });
        return () => {
          cleanupCalls += 1;
        };
      },
    };

    const store = usePluginManagerStore.getState();
    store.registerPlugin(plugin);

    expect(usePluginManagerStore.getState().activeIds["test-hot-plug"]).toBe(true);
    expect(
      usePluginManagerStore
        .getState()
        .slots["workspace.top"].some((entry) => entry.pluginId === "test-hot-plug"),
    ).toBe(true);
    expect(
      usePluginManagerStore
        .getState()
        .rightPanelSurfaces.some((entry) => entry.fullSurfaceId === "plugin:test-hot-plug:panel"),
    ).toBe(true);

    // Hot-disable without restart
    usePluginManagerStore.getState().disablePlugin("test-hot-plug");
    expect(cleanupCalls).toBe(1);
    expect(usePluginManagerStore.getState().activeIds["test-hot-plug"]).toBeUndefined();
    expect(
      usePluginManagerStore
        .getState()
        .slots["workspace.top"].some((entry) => entry.pluginId === "test-hot-plug"),
    ).toBe(false);
    expect(
      usePluginManagerStore
        .getState()
        .rightPanelSurfaces.some((entry) => entry.fullSurfaceId === "plugin:test-hot-plug:panel"),
    ).toBe(false);

    // Hot-re-enable without restart
    usePluginManagerStore.getState().enablePlugin("test-hot-plug");
    expect(usePluginManagerStore.getState().activeIds["test-hot-plug"]).toBe(true);
    expect(
      usePluginManagerStore
        .getState()
        .slots["workspace.top"].some((entry) => entry.pluginId === "test-hot-plug"),
    ).toBe(true);

    // Safe mode suspends all active plugins and restores when turned off
    usePluginManagerStore.getState().setSafeMode(true);
    expect(usePluginManagerStore.getState().activeIds["test-hot-plug"]).toBeUndefined();
    usePluginManagerStore.getState().setSafeMode(false);
    expect(usePluginManagerStore.getState().activeIds["test-hot-plug"]).toBe(true);

    // Clean up test plugin
    usePluginManagerStore.getState().disablePlugin("test-hot-plug");
  });
});

import { create } from "zustand";
import type {
  PluginRightPanelSurfaceContribution,
  PluginSlotName,
  PluginStorage,
  RegisteredRightPanelSurface,
  RegisteredSlotEntry,
  T3Plugin,
  T3PluginApi,
} from "./types";

const PLUGINS_ENABLED_STORAGE_KEY = "t3code:plugins:enabled:v1";
const PLUGINS_SAFE_MODE_STORAGE_KEY = "t3code:plugins:safe-mode:v1";

function getWindowStorage(): Storage | null {
  return typeof window !== "undefined" && window.localStorage !== undefined
    ? window.localStorage
    : null;
}

function readPersistedEnabledMap(): Record<string, boolean> {
  try {
    const raw = getWindowStorage()?.getItem(PLUGINS_ENABLED_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === "boolean") {
        result[key] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function persistEnabledMap(map: Readonly<Record<string, boolean>>): void {
  try {
    getWindowStorage()?.setItem(PLUGINS_ENABLED_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

function readInitialSafeMode(): boolean {
  try {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("safeMode") === "1") return true;
    }
    return getWindowStorage()?.getItem(PLUGINS_SAFE_MODE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function persistSafeMode(safeMode: boolean): void {
  try {
    if (safeMode) {
      getWindowStorage()?.setItem(PLUGINS_SAFE_MODE_STORAGE_KEY, "1");
    } else {
      getWindowStorage()?.removeItem(PLUGINS_SAFE_MODE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
}

function createPluginStorage(pluginId: string): PluginStorage {
  const prefix = `t3code:plugin:${pluginId}:`;
  return {
    getItem: (key) => {
      try {
        return getWindowStorage()?.getItem(`${prefix}${key}`) ?? null;
      } catch {
        return null;
      }
    },
    setItem: (key, value) => {
      try {
        getWindowStorage()?.setItem(`${prefix}${key}`, value);
      } catch {
        // Ignore storage errors.
      }
    },
    removeItem: (key) => {
      try {
        getWindowStorage()?.removeItem(`${prefix}${key}`);
      } catch {
        // Ignore storage errors.
      }
    },
  };
}

const EMPTY_SLOTS: Record<PluginSlotName, readonly RegisteredSlotEntry[]> = {
  "sidebar.left": [],
  "workspace.layout": [],
  "workspace.top": [],
  "workspace.overlay": [],
  "settings.panel": [],
};

// Runtime cleanup disposers per active plugin (kept outside reactive state).
const activeDisposers = new Map<string, Array<() => void>>();

interface PluginManagerState {
  readonly plugins: Readonly<Record<string, T3Plugin>>;
  readonly enabledById: Readonly<Record<string, boolean>>;
  readonly activeIds: Readonly<Record<string, boolean>>;
  readonly errorsById: Readonly<Record<string, string>>;
  readonly safeMode: boolean;
  readonly slots: Readonly<Record<PluginSlotName, readonly RegisteredSlotEntry[]>>;
  readonly rightPanelSurfaces: readonly RegisteredRightPanelSurface[];
  readonly registerPlugin: (plugin: T3Plugin) => void;
  readonly enablePlugin: (pluginId: string) => void;
  readonly disablePlugin: (pluginId: string) => void;
  readonly togglePlugin: (pluginId: string) => void;
  readonly setSafeMode: (safeMode: boolean) => void;
  readonly reportPluginError: (pluginId: string, errorMessage: string) => void;
}

function runDisposers(pluginId: string): void {
  const disposers = activeDisposers.get(pluginId);
  if (!disposers) return;
  activeDisposers.delete(pluginId);
  for (let index = disposers.length - 1; index >= 0; index -= 1) {
    try {
      disposers[index]?.();
    } catch (error) {
      console.error(`[PluginHost] cleanup error for plugin "${pluginId}"`, error);
    }
  }
}

export const usePluginManagerStore = create<PluginManagerState>((set, get) => {
  const activatePluginInternal = (plugin: T3Plugin): void => {
    const state = get();
    if (state.safeMode || state.activeIds[plugin.id]) return;

    const disposers: Array<() => void> = [];
    let slotSeq = 0;

    const api: T3PluginApi = {
      pluginId: plugin.id,
      storage: createPluginStorage(plugin.id),
      registerSlot: (slot, component, options) => {
        const key = `${plugin.id}:${options?.id ?? String(slotSeq++)}`;
        const entry: RegisteredSlotEntry = {
          key,
          pluginId: plugin.id,
          slot,
          order: options?.order ?? 100,
          component,
        };
        set((current) => {
          const existing = current.slots[slot].filter((item) => item.key !== key);
          const nextSlotEntries = [...existing, entry].toSorted((a, b) => a.order - b.order);
          return {
            slots: {
              ...current.slots,
              [slot]: nextSlotEntries,
            },
          };
        });
        const dispose = () => {
          set((current) => ({
            slots: {
              ...current.slots,
              [slot]: current.slots[slot].filter((item) => item.key !== key),
            },
          }));
        };
        disposers.push(dispose);
        return dispose;
      },
      registerRightPanelSurface: (surface: PluginRightPanelSurfaceContribution) => {
        const fullSurfaceId: `plugin:${string}` = `plugin:${plugin.id}:${surface.id}`;
        const entry: RegisteredRightPanelSurface = {
          ...surface,
          pluginId: plugin.id,
          fullSurfaceId,
        };
        set((current) => ({
          rightPanelSurfaces: [
            ...current.rightPanelSurfaces.filter((item) => item.fullSurfaceId !== fullSurfaceId),
            entry,
          ],
        }));
        const dispose = () => {
          set((current) => ({
            rightPanelSurfaces: current.rightPanelSurfaces.filter(
              (item) => item.fullSurfaceId !== fullSurfaceId,
            ),
          }));
        };
        disposers.push(dispose);
        return dispose;
      },
    };

    try {
      const cleanup = plugin.activate(api);
      if (typeof cleanup === "function") {
        disposers.push(cleanup);
      }
      activeDisposers.set(plugin.id, disposers);
      set((current) => {
        const nextErrors = { ...current.errorsById };
        delete nextErrors[plugin.id];
        return {
          activeIds: { ...current.activeIds, [plugin.id]: true },
          errorsById: nextErrors,
        };
      });
    } catch (error) {
      // Roll back partial registrations if activation threw.
      for (const dispose of disposers) {
        try {
          dispose();
        } catch {}
      }
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[PluginHost] failed to activate plugin "${plugin.id}":`, error);
      set((current) => ({
        errorsById: { ...current.errorsById, [plugin.id]: message },
      }));
    }
  };

  const deactivatePluginInternal = (pluginId: string): void => {
    runDisposers(pluginId);
    set((current) => {
      if (!current.activeIds[pluginId]) return current;
      const nextActive = { ...current.activeIds };
      delete nextActive[pluginId];
      return { activeIds: nextActive };
    });
  };

  return {
    plugins: {},
    enabledById: readPersistedEnabledMap(),
    activeIds: {},
    errorsById: {},
    safeMode: readInitialSafeMode(),
    slots: EMPTY_SLOTS,
    rightPanelSurfaces: [],

    registerPlugin: (plugin) => {
      const state = get();
      if (state.plugins[plugin.id]) return;
      const persistedEnabled = state.enabledById[plugin.id];
      const shouldEnable = persistedEnabled ?? plugin.defaultEnabled !== false;
      const nextEnabledById =
        persistedEnabled === undefined
          ? { ...state.enabledById, [plugin.id]: shouldEnable }
          : state.enabledById;
      set({
        plugins: { ...state.plugins, [plugin.id]: plugin },
        enabledById: nextEnabledById,
      });
      if (shouldEnable && !state.safeMode) {
        activatePluginInternal(plugin);
      }
    },

    enablePlugin: (pluginId) => {
      const state = get();
      const plugin = state.plugins[pluginId];
      if (!plugin) return;
      const nextEnabledById = { ...state.enabledById, [pluginId]: true };
      persistEnabledMap(nextEnabledById);
      set({ enabledById: nextEnabledById });
      if (!state.safeMode) {
        activatePluginInternal(plugin);
      }
    },

    disablePlugin: (pluginId) => {
      const state = get();
      const nextEnabledById = { ...state.enabledById, [pluginId]: false };
      persistEnabledMap(nextEnabledById);
      set({ enabledById: nextEnabledById });
      deactivatePluginInternal(pluginId);
    },

    togglePlugin: (pluginId) => {
      const state = get();
      if (state.enabledById[pluginId]) {
        state.disablePlugin(pluginId);
      } else {
        state.enablePlugin(pluginId);
      }
    },

    setSafeMode: (safeMode) => {
      const state = get();
      if (state.safeMode === safeMode) return;
      persistSafeMode(safeMode);
      set({ safeMode });
      if (safeMode) {
        for (const pluginId of Object.keys(state.activeIds)) {
          deactivatePluginInternal(pluginId);
        }
      } else {
        const latest = get();
        for (const plugin of Object.values(latest.plugins)) {
          if (latest.enabledById[plugin.id]) {
            activatePluginInternal(plugin);
          }
        }
      }
    },

    reportPluginError: (pluginId, errorMessage) => {
      set((current) => ({
        errorsById: { ...current.errorsById, [pluginId]: errorMessage },
      }));
    },
  };
});

export function getRegisteredRightPanelSurface(
  fullSurfaceId: string,
): RegisteredRightPanelSurface | undefined {
  return usePluginManagerStore
    .getState()
    .rightPanelSurfaces.find((item) => item.fullSurfaceId === fullSurfaceId);
}

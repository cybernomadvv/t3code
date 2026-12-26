import type { ThreadRouteTarget } from "~/threadRoutes";
import type { ComponentType } from "react";
import type { LucideIcon } from "lucide-react";

export type PluginSlotName =
  | "sidebar.left"
  | "workspace.layout"
  | "workspace.top"
  | "workspace.overlay"
  | "settings.panel";

export interface PluginSlotContext {
  readonly hidden?: boolean;
  readonly target?: ThreadRouteTarget;
  readonly closeMobileSidebar?: () => void;
}

export interface PluginRightPanelRenderContext {
  readonly cwd?: string | undefined;
}

export interface PluginRightPanelSurfaceContribution {
  /** Stable id within the plugin, e.g. "markdown". */
  readonly id: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly shortcut?: string;
  readonly render: ComponentType<PluginRightPanelRenderContext>;
}

export interface RegisteredRightPanelSurface extends PluginRightPanelSurfaceContribution {
  readonly pluginId: string;
  /** Globally unique surface id: `plugin:${pluginId}:${id}`. */
  readonly fullSurfaceId: `plugin:${string}`;
}

export interface PluginStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
  readonly removeItem: (key: string) => void;
}

export interface T3PluginApi {
  readonly pluginId: string;
  readonly registerSlot: (
    slot: PluginSlotName,
    component: ComponentType<PluginSlotContext>,
    options?: { readonly id?: string; readonly order?: number },
  ) => () => void;
  readonly registerRightPanelSurface: (surface: PluginRightPanelSurfaceContribution) => () => void;
  readonly storage: PluginStorage;
}

export interface T3Plugin {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly version: string;
  readonly defaultEnabled?: boolean;
  readonly activate: (api: T3PluginApi) => (() => void) | void;
}

export interface RegisteredSlotEntry {
  readonly key: string;
  readonly pluginId: string;
  readonly slot: PluginSlotName;
  readonly order: number;
  readonly component: ComponentType<PluginSlotContext>;
}

import { mSource, msg } from "gt-react";
import { WorkspaceTabBar } from "~/components/workspace-tabs/WorkspaceTabBar";
import type { PluginSlotContext, T3Plugin } from "../types";

const WORKSPACE_TABS_PLUGIN_ID = "workspace-tabs";

function WorkspaceTabsSlot({ hidden, target }: PluginSlotContext) {
  return target ? <WorkspaceTabBar target={target} hidden={hidden ?? false} /> : null;
}

export const workspaceTabsPlugin: T3Plugin = {
  id: WORKSPACE_TABS_PLUGIN_ID,
  name: "Workspace Tabs",
  description: mSource(msg("Drag threads and panel tabs into up to four resizable panes.")),
  version: "2.0.0",
  defaultEnabled: true,
  activate(api) {
    return api.registerSlot("workspace.layout", WorkspaceTabsSlot, {
      id: "workspace-tab-bar",
      order: 10,
    });
  },
};

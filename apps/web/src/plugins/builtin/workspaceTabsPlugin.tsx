import { mSource, msg } from "gt-react";
import { WorkspaceTabBar } from "~/components/workspace-tabs/WorkspaceTabBar";
import type { PluginSlotContext, T3Plugin } from "../types";

export const WORKSPACE_TABS_PLUGIN_ID = "workspace-tabs";

function WorkspaceTabsSlot({ hidden }: PluginSlotContext) {
  return <WorkspaceTabBar hidden={hidden ?? false} />;
}

export const workspaceTabsPlugin: T3Plugin = {
  id: WORKSPACE_TABS_PLUGIN_ID,
  name: "Workspace Tabs",
  description: mSource(
    msg(
      "Browser-style top tab bar for threads and notes with horizontal drag-and-drop tab reordering.",
    ),
  ),
  version: "1.0.0",
  defaultEnabled: true,
  activate(api) {
    return api.registerSlot("workspace.top", WorkspaceTabsSlot, {
      id: "workspace-tab-bar",
      order: 10,
    });
  },
};

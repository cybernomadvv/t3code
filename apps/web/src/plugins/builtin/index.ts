import { usePluginManagerStore } from "../pluginManager";
import { markdownEditorPlugin } from "./markdownEditorPlugin";
import { workspaceTabsPlugin } from "./workspaceTabsPlugin";

let bootstrapped = false;

/** Registers all built-in hot-pluggable extensions once at app startup. */
export function bootstrapBuiltinPlugins(): void {
  if (bootstrapped) return;
  bootstrapped = true;
  const manager = usePluginManagerStore.getState();
  manager.registerPlugin(markdownEditorPlugin);
  manager.registerPlugin(workspaceTabsPlugin);
}

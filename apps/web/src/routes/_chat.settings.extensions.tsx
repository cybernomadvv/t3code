import { createFileRoute } from "@tanstack/react-router";
import { ExtensionsSettingsPanel } from "../components/settings/ExtensionsSettingsPanel";

function SettingsExtensionsRoute() {
  return <ExtensionsSettingsPanel />;
}

export const Route = createFileRoute("/_chat/settings/extensions")({
  component: SettingsExtensionsRoute,
});

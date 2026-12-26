import { ShieldAlertIcon } from "lucide-react";
import { T, useGT } from "gt-react";
import { Badge } from "~/components/ui/badge";
import { Switch } from "~/components/ui/switch";
import { usePluginManagerStore } from "~/plugins/pluginManager";
import { SettingsPageContainer, SettingsRow, SettingsSection } from "./settingsLayout";

export function ExtensionsSettingsPanel() {
  const gt = useGT();
  const plugins = usePluginManagerStore((state) => state.plugins);
  const enabledById = usePluginManagerStore((state) => state.enabledById);
  const activeIds = usePluginManagerStore((state) => state.activeIds);
  const errorsById = usePluginManagerStore((state) => state.errorsById);
  const safeMode = usePluginManagerStore((state) => state.safeMode);
  const enablePlugin = usePluginManagerStore((state) => state.enablePlugin);
  const disablePlugin = usePluginManagerStore((state) => state.disablePlugin);
  const setSafeMode = usePluginManagerStore((state) => state.setSafeMode);

  const pluginList = Object.values(plugins).toSorted((left, right) =>
    left.name.localeCompare(right.name),
  );

  return (
    <SettingsPageContainer>
      <SettingsSection id="extensions-safe-mode" title={gt`Plugin Runtime`}>
        <SettingsRow
          title={gt`Safe mode`}
          description={
            <T>
              Temporarily suspend all custom plugins without deleting their stored data. You can
              also launch with ?safeMode=1.
            </T>
          }
          control={
            <Switch
              checked={safeMode}
              onCheckedChange={(checked) => setSafeMode(Boolean(checked))}
              aria-label={gt`Enable plugin safe mode`}
            />
          }
        />
      </SettingsSection>

      <SettingsSection id="extensions-installed" title={gt`Installed Extensions`}>
        {pluginList.length === 0 ? (
          <p className="px-1 py-4 text-sm text-muted-foreground">
            <T>No plugins registered.</T>
          </p>
        ) : (
          pluginList.map((plugin) => {
            const enabled = enabledById[plugin.id] === true;
            const active = activeIds[plugin.id] === true;
            const error = errorsById[plugin.id];
            return (
              <SettingsRow
                key={plugin.id}
                title={
                  <span className="inline-flex items-center gap-2">
                    <span>{plugin.name}</span>
                    <Badge variant="outline" size="sm">
                      v{plugin.version}
                    </Badge>
                    {error ? (
                      <Badge variant="error" size="sm">
                        <ShieldAlertIcon className="size-3" />
                        <T>Error</T>
                      </Badge>
                    ) : active ? (
                      <Badge variant="success" size="sm">
                        <T>Active</T>
                      </Badge>
                    ) : safeMode && enabled ? (
                      <Badge variant="warning" size="sm">
                        <T>Suspended</T>
                      </Badge>
                    ) : (
                      <Badge variant="secondary" size="sm">
                        <T>Disabled</T>
                      </Badge>
                    )}
                  </span>
                }
                description={
                  <span className="flex flex-col gap-1">
                    <span>{plugin.description}</span>
                    {error ? <span className="text-xs text-destructive">{error}</span> : null}
                  </span>
                }
                control={
                  <Switch
                    checked={enabled}
                    disabled={safeMode}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        enablePlugin(plugin.id);
                      } else {
                        disablePlugin(plugin.id);
                      }
                    }}
                    aria-label={gt`Toggle ${plugin.name}`}
                  />
                }
              />
            );
          })
        )}
      </SettingsSection>
    </SettingsPageContainer>
  );
}

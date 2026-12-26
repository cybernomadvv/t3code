import { Component, type ErrorInfo, type ReactNode } from "react";
import { usePluginManagerStore } from "./pluginManager";
import type { PluginSlotContext, PluginSlotName } from "./types";

interface PluginErrorBoundaryProps {
  readonly pluginId: string;
  readonly children: ReactNode;
  readonly fallback?: ReactNode;
}

interface PluginErrorBoundaryState {
  readonly hasError: boolean;
}

/** Isolates plugin rendering faults so a broken plugin never crashes the T3 Code host. */
export class PluginErrorBoundary extends Component<
  PluginErrorBoundaryProps,
  PluginErrorBoundaryState
> {
  override state: PluginErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): PluginErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[PluginHost] plugin "${this.props.pluginId}" crashed:`, error, info);
    usePluginManagerStore.getState().reportPluginError(this.props.pluginId, error.message);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback ?? null;
    }
    return this.props.children;
  }
}

export function PluginSlot({
  name,
  context = {},
  children,
}: {
  readonly name: PluginSlotName;
  readonly context?: PluginSlotContext;
  readonly children?: ReactNode;
}) {
  const entries = usePluginManagerStore((state) => state.slots[name]);
  if (entries.length === 0) {
    return children ?? null;
  }
  return (
    <>
      {(name === "workspace.layout" ? entries.slice(0, 1) : entries).map((entry) => {
        const PluginComponent = entry.component;
        return (
          <PluginErrorBoundary key={entry.key} pluginId={entry.pluginId} fallback={children}>
            <PluginComponent {...context} />
          </PluginErrorBoundary>
        );
      })}
    </>
  );
}

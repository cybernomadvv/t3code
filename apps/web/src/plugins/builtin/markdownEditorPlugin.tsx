import { useNavigate, useRouter } from "@tanstack/react-router";
import { FileText } from "lucide-react";
import { mSource, msg, useGT } from "gt-react";
import { MarkdownNotesEditor } from "~/components/markdown-notes/MarkdownNotesEditor";
import { SidebarMenuButton, SidebarMenuItem } from "~/components/ui/sidebar";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { selectThreadRightPanelState, useRightPanelStore } from "~/rightPanelStore";
import { resolveThreadRouteRef } from "~/threadRoutes";
import type { PluginRightPanelRenderContext, PluginSlotContext, T3Plugin } from "../types";

export const MARKDOWN_EDITOR_PLUGIN_ID = "markdown-editor";
export const MARKDOWN_EDITOR_SURFACE_ID = "markdown";
export const MARKDOWN_EDITOR_FULL_SURFACE_ID: `plugin:${string}` = `plugin:${MARKDOWN_EDITOR_PLUGIN_ID}:${MARKDOWN_EDITOR_SURFACE_ID}`;

function MarkdownSidebarTrigger({ closeMobileSidebar }: PluginSlotContext) {
  const gt = useGT();
  const router = useRouter();
  const navigate = useNavigate();

  const handleClick = () => {
    closeMobileSidebar?.();
    const activeThreadRef = resolveThreadRouteRef(router.state.matches.at(-1)?.params ?? {});
    if (activeThreadRef) {
      const store = useRightPanelStore.getState();
      const panelState = selectThreadRightPanelState(store.byThreadKey, activeThreadRef);
      if (panelState.isOpen && panelState.activeSurfaceId === MARKDOWN_EDITOR_FULL_SURFACE_ID) {
        store.close(activeThreadRef);
      } else {
        store.openPluginSurface(
          activeThreadRef,
          MARKDOWN_EDITOR_PLUGIN_ID,
          MARKDOWN_EDITOR_SURFACE_ID,
        );
      }
      return;
    }
    void navigate({ to: "/notes" });
  };

  return (
    <SidebarMenuItem>
      <Tooltip>
        <TooltipTrigger
          render={
            <SidebarMenuButton size="icon" aria-label={gt`Markdown Editor`} onClick={handleClick} />
          }
        >
          <FileText />
        </TooltipTrigger>
        <TooltipPopup side="top" sideOffset={6}>
          {gt`Markdown Editor`}
        </TooltipPopup>
      </Tooltip>
    </SidebarMenuItem>
  );
}

function MarkdownRightPanelSurface({ cwd }: PluginRightPanelRenderContext) {
  return <MarkdownNotesEditor cwd={cwd} />;
}

export const markdownEditorPlugin: T3Plugin = {
  id: MARKDOWN_EDITOR_PLUGIN_ID,
  name: "Markdown Editor",
  description: mSource(
    msg(
      "Side-by-side Markdown editor in the right panel and sidebar with draggable note tabs, live preview, and local persistence.",
    ),
  ),
  version: "1.0.0",
  defaultEnabled: true,
  activate(api) {
    const disposeSlot = api.registerSlot("sidebar.left", MarkdownSidebarTrigger, {
      id: "markdown-sidebar-trigger",
      order: 20,
    });
    const disposeSurface = api.registerRightPanelSurface({
      id: MARKDOWN_EDITOR_SURFACE_ID,
      label: "Markdown",
      icon: FileText,
      shortcut: "N",
      render: MarkdownRightPanelSurface,
    });
    return () => {
      disposeSlot();
      disposeSurface();
    };
  },
};

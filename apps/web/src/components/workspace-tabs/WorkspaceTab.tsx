import { resolveTerminalSessionLabel } from "@t3tools/shared/terminalLabelsCopy";
import { useKnownTerminalSessions } from "~/state/terminalSessions";
import { useDraggable } from "@dnd-kit/core";
import { scopeProjectRef, scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  resolveProjectDisplayTitle,
  selectProjectGroupingSettings,
} from "@t3tools/client-runtime/state/project-grouping";
import { scratchProjectDefaultLabel } from "@t3tools/client-runtime/state/scratch-project-title";
import { threadRuntimeIsActive } from "@t3tools/client-runtime/state/shell";
import { hasUnseenCompletion } from "@t3tools/client-runtime/state/thread-status";
import { resolveThreadOrigin } from "@t3tools/client-runtime/thread-origin";
import { useGT, useMessages } from "gt-react";
import { MessageSquare, X } from "lucide-react";
import { useState } from "react";
import { ProjectFavicon } from "../ProjectFavicon";
import { SurfaceIcon, surfaceTitle } from "../RightPanelTabs";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "../ui/menu";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { useClientSettings } from "~/hooks/useSettings";
import { useStableCallback } from "~/hooks/useStableCallback";
import { useTheme } from "~/hooks/useTheme";
import { cn } from "~/lib/utils";
import { useThreadPreviewState } from "~/previewStateStore";
import { selectThreadRightPanelState, useRightPanelStore } from "~/rightPanelStore";
import { useProject, useProjects, useThreadLastVisitedAt, useThreadShell } from "~/state/entities";
import { useProjectIconFallbacks } from "~/state/projects";
import { useThreadTitle } from "~/state/threadTitles";
import { textDirection } from "~/textDirection";
import { hasContent, type Pane, type WorkspaceTab } from "./workspaceTabsStore";

function revealTab(element: HTMLDivElement | null) {
  element?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

export function TabLabel({
  tab,
  overlay = false,
  active = false,
  onActivate,
  children,
}: {
  tab: WorkspaceTab;
  overlay?: boolean;
  active?: boolean;
  onActivate?: () => void;
  children?: React.ReactNode;
}) {
  const messages = useMessages();
  const { resolvedTheme } = useTheme();
  const surface = useRightPanelStore((state) =>
    tab.surfaceId === null
      ? null
      : selectThreadRightPanelState(state.byThreadKey, tab.ref).surfaces.find(
          (item) => item.id === tab.surfaceId,
        ),
  );
  const preview = useThreadPreviewState(surface?.kind === "preview" ? tab.ref : null);
  const sessions = useKnownTerminalSessions({
    environmentId: surface?.kind === "terminal" ? tab.ref.environmentId : null,
    threadId: tab.ref.threadId,
  });
  const terminalLabels = new Map(
    sessions?.map((session) => [
      session.target.terminalId,
      resolveTerminalSessionLabel(session.target.terminalId, session.state.summary, messages),
    ]),
  );
  const threadRef =
    surface?.kind === "thread" ? scopeThreadRef(tab.ref.environmentId, surface.threadId) : tab.ref;
  const shell = useThreadShell(threadRef);
  const visited = useThreadLastVisitedAt(threadRef);
  const project = useProject(shell ? scopeProjectRef(shell.environmentId, shell.projectId) : null);
  const settings = useClientSettings(selectProjectGroupingSettings);
  const projects = useProjects();
  const fallbacks = useProjectIconFallbacks(project, settings);
  const projectName = project
    ? (scratchProjectDefaultLabel(project, messages) ??
      resolveProjectDisplayTitle(project, projects, settings))
    : null;
  const origin = shell ? resolveThreadOrigin(shell, threadRef.environmentId) : null;
  const parent = origin && origin.kind !== "workflow" ? origin : null;
  const parentTitle = useThreadTitle(parent?.ref ?? null, threadRef.environmentId);
  const chat = !surface || surface.kind === "thread";
  if (tab.surfaceId ? !surface : !hasContent(shell)) return null;
  const title =
    surface && surface.kind !== "thread"
      ? surfaceTitle(surface, preview.sessions, terminalLabels, messages)
      : shell?.title.trim() || threadRef.threadId;
  const path = [
    projectName,
    parentTitle || parent?.title,
    !chat && shell?.title,
    surface?.kind === "file" ? surface.relativePath : title,
  ]
    .filter(Boolean)
    .join(" / ");
  const running = chat && (threadRuntimeIsActive(shell?.runtime) || shell?.remoteWorking);
  const unread =
    chat &&
    shell &&
    hasUnseenCompletion({
      ...shell,
      lastVisitedAt: visited ? new Date(visited.epochMilliseconds).toISOString() : null,
    });
  const label = (
    <>
      {surface ? (
        <SurfaceIcon
          surface={surface}
          previewCapturedUrl={null}
          previewUrl={null}
          theme={resolvedTheme}
          environmentId={tab.ref.environmentId}
          pullRequestStatusSeed={undefined}
        />
      ) : project ? (
        <ProjectFavicon
          project={project}
          fallbackProjects={fallbacks}
          className="size-3.5 shrink-0"
        />
      ) : (
        <MessageSquare className="size-3.5 shrink-0" />
      )}
      <span dir={chat ? textDirection(title) : "auto"} className="truncate">
        {title}
      </span>
      {running || unread ? (
        <span
          className={cn("size-1.5 shrink-0 rounded-full", running ? "bg-success" : "bg-primary")}
        />
      ) : null}
    </>
  );
  if (overlay)
    return (
      <div className="flex h-7 max-w-52 items-center gap-1.5 rounded-md border bg-popover/90 px-2 text-xs text-popover-foreground shadow-lg">
        {label}
      </div>
    );
  return (
    <div
      ref={active ? revealTab : null}
      data-workspace-tab={tab.id}
      className={cn(
        "group flex h-7 max-w-52 min-w-20 items-center gap-1 rounded-md border px-1.5 text-xs transition-colors",
        active
          ? "border-border bg-background text-foreground shadow-2xs"
          : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
      )}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              aria-pressed={active}
              className="flex h-full min-w-0 flex-1 items-center gap-1.5"
              onClick={onActivate}
            />
          }
        >
          {label}
        </TooltipTrigger>
        <TooltipPopup side="bottom">{path}</TooltipPopup>
      </Tooltip>
      {children}
    </div>
  );
}

export function Tab({
  tab,
  pane,
  onActivate,
  onClose,
  over,
}: {
  tab: WorkspaceTab;
  pane: Pane;
  onActivate: () => void;
  onClose: (ids: string[]) => void;
  over: boolean;
}) {
  const gt = useGT();
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: tab.id, data: { tab } });
  const active = pane.selected === tab.id;
  const index = pane.tabs.indexOf(tab);
  const activate = useStableCallback(onActivate);
  const close = useStableCallback(() => onClose([tab.id]));
  return (
    <div
      ref={setNodeRef}
      data-workspace-dragging={isDragging || undefined}
      {...listeners}
      className={cn(
        "shrink-0 touch-none select-none empty:hidden",
        isDragging && "opacity-40",
        over && "ring-1 ring-primary rounded-md",
      )}
      onAuxClick={(event) => {
        if (event.button === 1) {
          event.preventDefault();
          close();
        }
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setMenu({ x: event.clientX, y: event.clientY });
      }}
    >
      <TabLabel tab={tab} active={active} onActivate={activate}>
        <button
          type="button"
          className={cn(
            "rounded p-0.5 hover:bg-muted focus-visible:opacity-100",
            !active && "opacity-0 group-hover:opacity-100",
          )}
          aria-label={gt`Close tab`}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={close}
        >
          <X className="size-3" />
        </button>
      </TabLabel>
      {menu ? (
        <Menu
          open
          onOpenChange={(open) => {
            if (!open) setMenu(null);
          }}
          modal={false}
        >
          <MenuTrigger
            render={
              <button
                aria-hidden
                type="button"
                tabIndex={-1}
                className="pointer-events-none fixed size-px opacity-0"
                style={{ left: menu.x, top: menu.y }}
              />
            }
          />
          <MenuPopup side="bottom" align="start">
            <MenuItem onClick={close}>{gt`Close Tab`}</MenuItem>
            {pane.tabs.length > 1 ? (
              <MenuItem
                onClick={() =>
                  onClose(pane.tabs.filter((item) => item !== tab).map((item) => item.id))
                }
              >{gt`Close Other Tabs`}</MenuItem>
            ) : null}
            {index < pane.tabs.length - 1 ? (
              <>
                <MenuSeparator />
                <MenuItem
                  onClick={() => onClose(pane.tabs.slice(index + 1).map((item) => item.id))}
                >{gt`Close Tabs to the Right`}</MenuItem>
              </>
            ) : null}
          </MenuPopup>
        </Menu>
      ) : null}
    </div>
  );
}

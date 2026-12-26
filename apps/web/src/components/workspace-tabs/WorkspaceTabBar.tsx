import { useRightPanelSurfaceClose } from "~/hooks/useRightPanelSurfaceClose";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragMoveEvent,
} from "@dnd-kit/core";
import {
  scopeProjectRef,
  scopedThreadKey,
  scopeThreadRef,
} from "@t3tools/client-runtime/environment";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { PanelRight, Plus } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ThreadRouteView } from "../ThreadRouteView";
import { Button } from "../ui/button";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { useComposerDraftStore } from "~/composerDraftStore";
import { useNewThreadHandler } from "~/hooks/useHandleNewThread";
import { useStableCallback } from "~/hooks/useStableCallback";
import { readNewThreadProjectRef } from "~/lib/newThreadProject";
import { cn } from "~/lib/utils";
import {
  registerWorkspaceDrag,
  WorkspacePanelContext,
  type SplitControls,
  type Point,
  type WorkspaceDrag,
} from "~/plugins/workspaceHost";
import { selectThreadRightPanelState, useRightPanelStore } from "~/rightPanelStore";
import { readThreadShell, useQuietThreadShellSelector } from "~/state/entities";
import { buildThreadRouteParams, type ThreadRouteTarget } from "~/threadRoutes";
import { WorkspaceLayout } from "./WorkspaceLayout";
import { Tab, TabLabel } from "./WorkspaceTab";
import {
  activePane,
  dockedPanel,
  dropZone,
  focus,
  followRoute,
  hasContent,
  leaves,
  loadWorkspace,
  MAX_PANES,
  place,
  removeTabs,
  saveWorkspace,
  selection,
  workspaceTab,
  type Pane,
  type Workspace,
  type WorkspaceTab,
  type Zone,
} from "./workspaceTabsStore";

declare module "@tanstack/react-router" {
  interface HistoryState {
    workspaceSurface?: string;
  }
}

interface Landing {
  pane: string;
  zone: Zone;
  over?: string | undefined;
}
function hitTest(
  point: Point,
  panes: Pane[],
  source: "sidebar" | "panel" | "workspace",
  tab: WorkspaceTab,
): Landing | "panel" | null {
  const element = document.elementFromPoint(point.x, point.y);
  if (!element) return null;
  if (element.closest('[data-workspace-area="panel"], [data-workspace-return]'))
    return source === "workspace" && tab.surfaceId ? "panel" : null;
  if (source === "sidebar" && element.closest("[data-thread-context-drop]")) return null;
  const host = element.closest<HTMLElement>("[data-workspace-pane]");
  const pane = panes.find((item) => item.id === host?.dataset.workspacePane);
  if (!host || !pane) return null;
  const bounds = host.getBoundingClientRect();
  const onStrip = element.closest("[data-workspace-tab-bar]");
  const over = element.closest<HTMLElement>("[data-workspace-tab]")?.dataset.workspaceTab;
  const onlyTab = pane.tabs.length === 1 && pane.tabs[0]?.id === tab.id && !pane.temporary;
  const zone =
    onStrip || onlyTab
      ? "center"
      : dropZone(
          (point.x - bounds.left) / bounds.width,
          (point.y - bounds.top) / bounds.height,
          panes.length,
        );
  const sorting = source === "workspace" && pane.tabs.some((item) => item.id === tab.id);
  return { pane: pane.id, zone, over: panes.length < MAX_PANES || sorting ? over : undefined };
}
function pointer(event: DragMoveEvent): Point {
  const start = event.activatorEvent as PointerEvent;
  return { x: start.clientX + event.delta.x, y: start.clientY + event.delta.y };
}
function routeFor(tab: WorkspaceTab): ThreadRouteTarget {
  const draftId = tab.surfaceId && useComposerDraftStore.getState().getDraftIdByRef(tab.ref);
  return draftId ? { kind: "draft", draftId } : { kind: "server", threadRef: tab.ref };
}
function paneTarget(pane: Pane) {
  const tab = selection(pane);
  return tab ? routeFor(tab) : pane.temporary;
}
function paneRef(pane: Pane) {
  const tab = selection(pane);
  if (tab) return tab.ref;
  const target = pane.temporary;
  if (target?.kind === "server") return target.threadRef;
  const draft = target && useComposerDraftStore.getState().getDraftSession(target.draftId);
  return draft ? scopeThreadRef(draft.environmentId, draft.threadId) : null;
}
function panelIds(tabs: WorkspaceTab[], key: string | null) {
  return tabs.flatMap((tab) =>
    tab.surfaceId && scopedThreadKey(tab.ref) === key ? [tab.surfaceId] : [],
  );
}
const noDetached: readonly string[] = [];
function PaneSlot({
  id,
  register,
  activate,
}: {
  id: string;
  register: (id: string, element: HTMLDivElement | null) => void;
  activate: () => void;
}) {
  const attach = useStableCallback((element: HTMLDivElement | null) => register(id, element));
  return (
    <div
      ref={attach}
      onPointerDownCapture={activate}
      className="flex h-full shrink-0 items-center"
    />
  );
}
function PaneContent({
  pane,
  hidden,
  active,
  ids,
  split,
}: {
  split: SplitControls | null;
  pane: Pane;
  hidden: boolean;
  active: boolean;
  ids: readonly string[];
}) {
  const view = paneTarget(pane);
  const surfaceId = selection(pane)?.surfaceId ?? null;
  if (!view) return null;
  return (
    <WorkspacePanelContext value={{ surfaceId, split, docked: (panel) => dockedPanel(panel, ids) }}>
      <ThreadRouteView target={view} background={hidden} inactive={!active || !!surfaceId} />
    </WorkspacePanelContext>
  );
}
function DropPreview({ zone }: { zone: Zone | null }) {
  const gt = useGT();
  return (
    <div
      data-workspace-drop={zone ?? undefined}
      className={cn(
        "pointer-events-none absolute inset-1 z-30 flex items-center justify-center rounded-lg border border-primary/60 bg-primary/10 transition-[inset,opacity,scale] duration-150 motion-reduce:transition-none",
        !zone && "scale-95 opacity-0",
        zone === "left" && "right-1/2",
        zone === "right" && "left-1/2",
        zone === "top" && "bottom-1/2",
        zone === "bottom" && "top-1/2",
      )}
    >
      {zone === "center" ? (
        <span className="rounded-md border bg-popover px-3 py-1.5 text-xs text-popover-foreground shadow-sm">{gt`Add to this pane`}</span>
      ) : null}
    </div>
  );
}
type CloseRegistry = React.RefObject<Map<string, (ids: Set<string>) => void>>;
function PanelCloseHandler({ tab, registry }: { tab: WorkspaceTab; registry: CloseRegistry }) {
  const { closeSelectedSurfaces } = useRightPanelSurfaceClose({
    threadRef: tab.ref,
    terminalLabelsById: new Map(),
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- route close requests through the native owner even when the tab is not the visible pane
  useLayoutEffect(() => {
    const key = scopedThreadKey(tab.ref);
    const handlers = registry.current;
    handlers.set(key, (ids) => {
      const panel = selectThreadRightPanelState(useRightPanelStore.getState().byThreadKey, tab.ref);
      closeSelectedSurfaces(
        panel.surfaces.filter((item) => ids.has(workspaceTab(tab.ref, item.id).id)),
      );
    });
    return () => {
      handlers.delete(key);
    };
  }, [registry, tab, closeSelectedSurfaces]);
  return null;
}
export function WorkspaceTabBar({
  target,
  hidden,
}: {
  target: ThreadRouteTarget;
  hidden: boolean;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const startThread = useNewThreadHandler();
  const surfaceKey = useLocation({ select: (location) => location.state.workspaceSurface });
  const eligible = useQuietThreadShellSelector(
    target.kind === "server" ? target.threadRef : null,
    hasContent,
  );
  const route = JSON.stringify([
    target.kind === "server" ? scopedThreadKey(target.threadRef) : target.draftId,
    eligible,
    surfaceKey,
  ]);
  const [previous, setPrevious] = useState<string | null>(null);
  const [state, setState] = useState(loadWorkspace);
  if (!hidden && route !== previous) {
    setPrevious(route);
    setState(followRoute(state, target, eligible, surfaceKey));
  }
  const panes = leaves(state.root);
  const [zoom, setZoom] = useState<string | null>(null);
  const maximized = panes.length > 1 && zoom === state.active ? zoom : null;
  if (zoom !== maximized) setZoom(null);
  const [slots, setSlots] = useState<Record<string, HTMLDivElement | null>>({});
  const registerSlot = useStableCallback((id: string, element: HTMLDivElement | null) => {
    setSlots((prev) => (prev[id] === element ? prev : { ...prev, [id]: element }));
  });
  const [ownersByArea, setOwnersByArea] = useState<Record<string, string>>({});
  const tabs = panes.flatMap((item) => item.tabs);
  const detached = tabs.filter((tab) => tab.surfaceId !== null);
  const closeRegistry = useRef(new Map<string, (ids: Set<string>) => void>());
  const owners = new Map(detached.map((tab) => [scopedThreadKey(tab.ref), tab]));
  const [landing, setLanding] = useState<Landing | "panel" | null>(null);
  const [dragging, setDragging] = useState<WorkspaceTab | null>(null);
  const [ghost, setGhost] = useState<{ tab: WorkspaceTab; point: Point } | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- persist committed layout changes without writing storage on every resize event
  useEffect(() => {
    const timer = window.setTimeout(() => saveWorkspace(state), 150);
    const save = () => saveWorkspace(state);
    window.addEventListener("pagehide", save);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [state]);
  const commit = (next: Workspace) => {
    setState(next);
    const active = activePane(next);
    const current = selection(active);
    const nextTarget = paneTarget(active);
    const history = current?.surfaceId ? { workspaceSurface: current.id } : {};
    if (nextTarget?.kind === "server") {
      void navigate({
        to: "/$environmentId/$threadId",
        params: buildThreadRouteParams(nextTarget.threadRef),
        state: history,
      });
    } else if (nextTarget?.kind === "draft") {
      void navigate({
        to: "/draft/$draftId",
        params: { draftId: nextTarget.draftId },
        state: history,
      });
    } else {
      saveWorkspace(next);
      void navigate({ to: "/" });
    }
  };
  const missingSurface = useRightPanelStore((panels) =>
    detached.some(
      (tab) =>
        !selectThreadRightPanelState(panels.byThreadKey, tab.ref).surfaces.some(
          (item) => item.id === tab.surfaceId,
        ),
    ),
  );
  const prune = useStableCallback(() => {
    const { byThreadKey } = useRightPanelStore.getState();
    let next = state;
    for (const pane of panes) {
      const missing = pane.tabs.filter(
        (tab) =>
          tab.surfaceId &&
          !selectThreadRightPanelState(byThreadKey, tab.ref).surfaces.some(
            (surface) => surface.id === tab.surfaceId,
          ),
      );
      if (missing.length) next = removeTabs(next, pane, new Set(missing.map((tab) => tab.id)));
    }
    if (next !== state) {
      if (
        next.active !== state.active ||
        selection(activePane(next)) !== selection(activePane(state))
      )
        commit(next);
      else setState(next);
    }
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- native panel actions may close a terminal, preview or side chat from inside its content
  useEffect(() => {
    if (missingSurface) prune();
  }, [missingSurface, prune]);
  const cancel = () => {
    setLanding(null);
    setDragging(null);
    setGhost(null);
  };
  const drop = (tab: WorkspaceTab, destination: ReturnType<typeof hitTest>) => {
    if (!destination) return false;
    const store = useRightPanelStore.getState();
    if (destination === "panel") {
      const source = panes.find((pane) => pane.tabs.some((item) => item.id === tab.id));
      if (!source || !tab.surfaceId) return false;
      const without = removeTabs(state, source, new Set([tab.id]));
      store.activateSurface(tab.ref, tab.surfaceId);
      const owner = routeFor(tab);
      commit(
        followRoute(
          without,
          owner,
          owner.kind === "server" && hasContent(readThreadShell(tab.ref)),
        ),
      );
      return true;
    }
    if (!tab.surfaceId && !hasContent(readThreadShell(tab.ref))) return false;
    const next = place(state, tab, destination.pane, destination.zone, destination.over);
    if (tab.surfaceId && !detached.some((item) => item.id === tab.id)) {
      const original = selectThreadRightPanelState(store.byThreadKey, tab.ref);
      const surface = original.surfaces.find((item) => item.id === tab.surfaceId);
      if (!surface) return false;
      if (surface.kind === "file" && !surface.attachment)
        store.keepFile(tab.ref, surface.relativePath);
      const docked = dockedPanel(original, panelIds([...detached, tab], scopedThreadKey(tab.ref)));
      if (docked.activeSurfaceId) store.activateSurface(tab.ref, docked.activeSurfaceId);
      else store.close(tab.ref);
    }
    commit(next);
    return true;
  };
  const moveExternal = useStableCallback((drag: WorkspaceDrag, point: Point) => {
    const tab = workspaceTab(drag.ref, drag.surfaceId);
    const next = hitTest(point, panes, drag.source, tab);
    setLanding(next);
    setGhost(drag.source === "panel" && next ? { tab, point } : null);
  });
  const dropExternal = useStableCallback((drag: WorkspaceDrag, point: Point) => {
    const tab = workspaceTab(drag.ref, drag.surfaceId);
    return drop(tab, hitTest(point, panes, drag.source, tab));
  });
  const cancelExternal = useStableCallback(cancel);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- connect the sidebar and panel's independent native sensors only while this slot is mounted
  useLayoutEffect(
    () =>
      hidden
        ? undefined
        : registerWorkspaceDrag({ move: moveExternal, drop: dropExternal, cancel: cancelExternal }),
    [hidden, moveExternal, dropExternal, cancelExternal],
  );
  const renderPane = (pane: Pane) => {
    const active = pane.id === state.active;
    const ref = paneRef(pane);
    const ids = detached.length ? panelIds(detached, ref && scopedThreadKey(ref)) : noDetached;
    const preview = landing && landing !== "panel" && landing.pane === pane.id ? landing : null;
    const switchTo = () => {
      if (!active) commit(focus(state, pane));
    };
    const key = ref && scopedThreadKey(ref);
    const siblings = panes.filter((item) => {
      const other = paneRef(item);
      return other && scopedThreadKey(other) === key;
    });
    const owns = (area: string) => {
      const preferred = ownersByArea[`${key}:${area}`];
      const owner =
        siblings.find((item) => item.id === preferred) ??
        siblings.find((item) => !selection(item)?.surfaceId) ??
        siblings[0];
      return !owner || owner.id === pane.id;
    };
    const split: SplitControls | null =
      panes.length > 1
        ? {
            slot: slots[pane.id] ?? null,
            maximized: maximized === pane.id,
            toggleMaximized: () => {
              switchTo();
              setZoom(maximized === pane.id ? null : pane.id);
            },
            ownsPanel: owns("panel"),
            ownsTerminal: owns("terminal"),
            claim: (area) => setOwnersByArea((prev) => ({ ...prev, [`${key}:${area}`]: pane.id })),
          }
        : null;
    const newThread = () => {
      setState(focus(state, pane));
      const owner = ref && readThreadShell(ref);
      if (owner)
        void startThread(
          readNewThreadProjectRef(scopeProjectRef(owner.environmentId, owner.projectId)),
        );
      else void navigate({ to: "/" });
    };
    const close = (closing: string[]) => {
      const ids = new Set(closing);
      const closingTabs = pane.tabs.filter((tab) => ids.has(tab.id));
      const surfaceOwners = new Set(
        closingTabs.filter((item) => item.surfaceId).map((item) => scopedThreadKey(item.ref)),
      );
      for (const key of surfaceOwners) closeRegistry.current.get(key)?.(ids);
      const chats = new Set(closingTabs.filter((item) => !item.surfaceId).map((item) => item.id));
      if (!chats.size) return;
      const next = removeTabs(state, pane, chats);
      if (active && (!pane.selected || chats.has(pane.selected))) commit(next);
      else setState(next);
    };
    return (
      <section
        data-workspace-pane={pane.id}
        className={cn(
          "relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
          panes.length > 1 && active && "ring-1 ring-primary/30 ring-inset",
        )}
      >
        {!hidden && (panes.length > 1 || (pane.selected && pane.tabs.length)) ? (
          <div
            data-workspace-tab-bar=""
            className={cn(
              "[[data-sidebar-state=collapsed]:not([data-sidebar-drag-state=expanded])_[data-workspace-left]_&]:pl-(--workspace-titlebar-content-left) [[data-sidebar-drag-state=collapsed]_[data-workspace-left]_&]:pl-(--workspace-titlebar-content-left) max-md:[[data-workspace-left]_&]:pl-(--workspace-titlebar-content-left) wco:[[data-workspace-right]_&]:pr-(--workspace-native-controls-inset)",
              "flex h-9 shrink-0 items-center gap-1 border-b bg-muted/20 px-2 [-webkit-app-region:no-drag]",
              active && "bg-muted/50",
              panes.length === 1 && "not-has-[[data-workspace-tab]]:hidden",
            )}
          >
            <div className="flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
              {pane.tabs.map((tab) => (
                <Tab
                  key={tab.id}
                  tab={tab}
                  pane={pane}
                  onActivate={() => {
                    const next = focus(state, pane, tab);
                    if (next !== state) commit(next);
                  }}
                  onClose={close}
                  over={preview?.over === tab.id}
                />
              ))}
            </div>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    size="icon-xs"
                    variant="ghost-muted"
                    aria-label={gt`Create thread in this pane`}
                    onClick={newThread}
                  />
                }
              >
                <Plus className="size-3.5" />
              </TooltipTrigger>
              <TooltipPopup side="bottom">{gt`New thread`}</TooltipPopup>
            </Tooltip>
            <div className="h-full flex-1" onPointerDown={switchTo} />
            {split ? <PaneSlot id={pane.id} register={registerSlot} activate={switchTo} /> : null}
          </div>
        ) : null}
        <div
          onPointerDownCapture={switchTo}
          onFocusCapture={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
              switchTo();
          }}
          className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden [&>main]:h-full!"
        >
          <PaneContent
            pane={pane}
            split={split}
            hidden={hidden || (!!maximized && !active)}
            active={active}
            ids={ids}
          />
        </div>
        <DropPreview zone={preview && !preview.over ? preview.zone : null} />
      </section>
    );
  };
  return (
    <DndContext
      sensors={sensors}
      autoScroll={false}
      onDragStart={({ active }) => setDragging(active.data.current?.tab)}
      onDragMove={(event) => {
        if (dragging) setLanding(hitTest(pointer(event), panes, "workspace", dragging));
      }}
      onDragEnd={(event) => {
        if (dragging) drop(dragging, hitTest(pointer(event), panes, "workspace", dragging));
        cancel();
      }}
      onDragCancel={cancel}
    >
      {Array.from(owners, ([key, tab]) => (
        <PanelCloseHandler key={key} registry={closeRegistry} tab={tab} />
      ))}
      <WorkspaceLayout
        root={state.root}
        maximized={maximized}
        onChange={(root) => setState({ ...state, root })}
        contents={new Map(panes.map((pane) => [pane, renderPane(pane)]))}
      />
      {dragging?.surfaceId ? (
        <div
          data-workspace-return=""
          className={cn(
            "absolute inset-y-0 right-0 z-40 flex w-12 items-center justify-center border-l bg-muted/80 text-muted-foreground",
            landing === "panel" && "bg-accent text-accent-foreground",
          )}
        >
          <PanelRight className="size-5" />
        </div>
      ) : null}
      {createPortal(
        <DragOverlay dropAnimation={null} className="pointer-events-none opacity-85">
          {dragging ? <TabLabel tab={dragging} overlay /> : null}
        </DragOverlay>,
        document.body,
      )}
      {ghost
        ? createPortal(
            <div
              className="pointer-events-none fixed z-50 opacity-85"
              style={{ left: ghost.point.x + 10, top: ghost.point.y + 10 }}
            >
              <TabLabel tab={ghost.tab} overlay />
            </div>,
            document.body,
          )
        : null}
    </DndContext>
  );
}

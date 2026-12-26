import {
  closestCenter,
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToHorizontalAxis } from "@dnd-kit/modifiers";
import { horizontalListSortingStrategy, SortableContext, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useLocation, useMatches, useNavigate } from "@tanstack/react-router";
import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { FileText, MessageSquare, Plus, X } from "lucide-react";
import { useGT } from "gt-react";
import { useEffect, useState, type MouseEvent as ReactMouseEvent } from "react";
import { Button } from "~/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "~/components/ui/menu";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { readThreadShell } from "~/state/entities";
import { resolveThreadRouteTarget } from "~/threadRoutes";
import { cn } from "~/lib/utils";
import { useWorkspaceTabsStore, type WorkspaceTab } from "./workspaceTabsStore";

interface SortableWorkspaceTabProps {
  readonly tab: WorkspaceTab;
  readonly isActive: boolean;
  readonly hasOtherTabs: boolean;
  readonly hasTabsToRight: boolean;
  readonly onActivate: () => void;
  readonly onClose: () => void;
  readonly onCloseOthers: () => void;
  readonly onCloseToRight: () => void;
}

function SortableWorkspaceTab({
  tab,
  isActive,
  hasOtherTabs,
  hasTabsToRight,
  onActivate,
  onClose,
  onCloseOthers,
  onCloseToRight,
}: SortableWorkspaceTabProps) {
  const gt = useGT();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPoint, setMenuPoint] = useState({ x: 0, y: 0 });

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: tab.id,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  const handleAuxClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.button === 1) {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
  };

  const handleContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setMenuPoint({ x: event.clientX, y: event.clientY });
    setMenuOpen(true);
  };

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        data-workspace-tab={tab.id}
        onAuxClick={handleAuxClick}
        onContextMenu={handleContextMenu}
        className={cn(
          "group relative flex h-7 max-w-[200px] min-w-[84px] shrink-0 items-center gap-1.5 rounded-md border px-2 text-xs select-none [-webkit-app-region:no-drag] transition-colors",
          isActive
            ? "border-border/80 bg-background font-medium text-foreground shadow-2xs"
            : "border-transparent bg-transparent text-muted-foreground hover:bg-accent/50 hover:text-foreground",
          isDragging && "z-20 cursor-grabbing opacity-85 shadow-md",
        )}
      >
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-1.5 truncate text-left"
          onClick={onActivate}
        >
          {tab.kind === "notes" ? (
            <FileText className="size-3.5 shrink-0 opacity-75" />
          ) : (
            <MessageSquare className="size-3.5 shrink-0 opacity-75" />
          )}
          <span className="truncate">{tab.title}</span>
        </button>

        <button
          type="button"
          aria-label={gt`Close tab`}
          className={cn(
            "rounded p-0.5 transition-opacity hover:bg-muted",
            isActive
              ? "opacity-70 hover:opacity-100"
              : "opacity-0 group-hover:opacity-70 hover:!opacity-100",
          )}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
        >
          <X className="size-3" />
        </button>
      </div>

      <Menu open={menuOpen} onOpenChange={setMenuOpen} modal={false}>
        <MenuTrigger
          render={
            <button
              type="button"
              aria-hidden
              tabIndex={-1}
              className="pointer-events-none fixed size-px opacity-0"
              style={{ left: menuPoint.x, top: menuPoint.y }}
            />
          }
        />
        <MenuPopup side="bottom" align="start" sideOffset={4}>
          <MenuItem onClick={onClose}>{gt`Close Tab`}</MenuItem>
          {hasOtherTabs ? (
            <MenuItem onClick={onCloseOthers}>{gt`Close Other Tabs`}</MenuItem>
          ) : null}
          {hasTabsToRight ? (
            <>
              <MenuSeparator />
              <MenuItem onClick={onCloseToRight}>{gt`Close Tabs to the Right`}</MenuItem>
            </>
          ) : null}
        </MenuPopup>
      </Menu>
    </>
  );
}

export function WorkspaceTabBar({ hidden = false }: { readonly hidden?: boolean }) {
  const gt = useGT();
  const navigate = useNavigate();
  const location = useLocation();
  const matches = useMatches();

  const tabs = useWorkspaceTabsStore((state) => state.tabs);
  const activeTabId = useWorkspaceTabsStore((state) => state.activeTabId);
  const openOrActivateTab = useWorkspaceTabsStore((state) => state.openOrActivateTab);
  const closeTab = useWorkspaceTabsStore((state) => state.closeTab);
  const closeOtherTabs = useWorkspaceTabsStore((state) => state.closeOtherTabs);
  const closeTabsToRight = useWorkspaceTabsStore((state) => state.closeTabsToRight);
  const reorderTabs = useWorkspaceTabsStore((state) => state.reorderTabs);

  const lastParams = (matches.at(-1)?.params ?? {}) as Partial<
    Record<"environmentId" | "threadId" | "draftId", string>
  >;

  const notesTabTitle = gt`Markdown Notes`;
  const newThreadTabTitle = gt`New Thread`;
  const defaultThreadTabTitle = gt`Thread`;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- keeps the external workspace-tabs store in sync with TanStack Router location changes
  useEffect(() => {
    const pathname = location.pathname;
    if (pathname === "/notes" || pathname === "/notes/") {
      openOrActivateTab({
        id: "notes",
        kind: "notes",
        title: notesTabTitle,
        path: "/notes",
      });
      return;
    }

    const target = resolveThreadRouteTarget(lastParams);
    if (!target) return;

    if (target.kind === "server") {
      const shell = readThreadShell(target.threadRef);
      const title = shell?.title?.trim() || defaultThreadTabTitle;
      openOrActivateTab({
        id: `thread:${target.threadRef.environmentId}:${target.threadRef.threadId}`,
        kind: "thread",
        environmentId: target.threadRef.environmentId,
        threadId: target.threadRef.threadId,
        title,
        path: pathname,
      });
    } else if (target.kind === "draft") {
      openOrActivateTab({
        id: `draft:${target.draftId}`,
        kind: "draft",
        draftId: target.draftId,
        title: newThreadTabTitle,
        path: pathname,
      });
    }
  }, [
    defaultThreadTabTitle,
    lastParams,
    location.pathname,
    newThreadTabTitle,
    notesTabTitle,
    openOrActivateTab,
  ]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- mirrors live thread title renames from the entity registry into persisted workspace tabs
  useEffect(() => {
    const updateTabTitle = useWorkspaceTabsStore.getState().updateTabTitle;
    for (const tab of tabs) {
      if (tab.kind !== "thread") continue;
      const shell = readThreadShell(
        scopeThreadRef(EnvironmentId.make(tab.environmentId), ThreadId.make(tab.threadId)),
      );
      const liveTitle = shell?.title?.trim();
      if (liveTitle && liveTitle !== tab.title) {
        updateTabTitle(tab.id, liveTitle);
      }
    }
  }, [tabs]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    reorderTabs(String(active.id), String(over.id));
  };

  if (hidden || tabs.length === 0) {
    return null;
  }

  return (
    <div
      data-workspace-tab-bar=""
      className="flex h-9 shrink-0 items-center gap-1 border-b border-border/70 bg-muted/20 px-2"
    >
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToHorizontalAxis]}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={tabs.map((tab) => tab.id)}
            strategy={horizontalListSortingStrategy}
          >
            {tabs.map((tab, index) => (
              <SortableWorkspaceTab
                key={tab.id}
                tab={tab}
                isActive={tab.id === activeTabId}
                hasOtherTabs={tabs.length > 1}
                hasTabsToRight={index < tabs.length - 1}
                onActivate={() => {
                  void navigate({ to: tab.path });
                }}
                onClose={() => {
                  const nextPath = closeTab(tab.id);
                  if (nextPath !== null) {
                    void navigate({ to: nextPath });
                  }
                }}
                onCloseOthers={() => {
                  closeOtherTabs(tab.id);
                  if (tab.id !== activeTabId) {
                    void navigate({ to: tab.path });
                  }
                }}
                onCloseToRight={() => {
                  closeTabsToRight(tab.id);
                }}
              />
            ))}
          </SortableContext>
        </DndContext>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost-muted"
                size="icon-xs"
                className="size-6 shrink-0 [-webkit-app-region:no-drag]"
                aria-label={gt`New thread tab`}
                onClick={() => void navigate({ to: "/new" })}
              />
            }
          >
            <Plus className="size-3.5" />
          </TooltipTrigger>
          <TooltipPopup side="bottom" sideOffset={4}>
            {gt`New thread`}
          </TooltipPopup>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost-muted"
                size="icon-xs"
                className="size-6 shrink-0 [-webkit-app-region:no-drag]"
                aria-label={gt`Open Markdown notes`}
                onClick={() => void navigate({ to: "/notes" })}
              />
            }
          >
            <FileText className="size-3.5" />
          </TooltipTrigger>
          <TooltipPopup side="bottom" sideOffset={4}>
            {gt`Markdown Notes`}
          </TooltipPopup>
        </Tooltip>
      </div>
    </div>
  );
}

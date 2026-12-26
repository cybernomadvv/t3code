import { createContext } from "react";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ThreadRightPanelState } from "~/rightPanelStore";

export interface WorkspaceDrag {
  source: "sidebar" | "panel";
  ref: ScopedThreadRef;
  surfaceId: string | null;
}
export interface Point {
  x: number;
  y: number;
}
interface WorkspaceDragHandler {
  move: (drag: WorkspaceDrag, point: Point) => void;
  drop: (drag: WorkspaceDrag, point: Point) => boolean;
  cancel: () => void;
}
let handler: WorkspaceDragHandler | null = null;
export function registerWorkspaceDrag(handlerToRegister: WorkspaceDragHandler) {
  handler = handlerToRegister;
  return () => {
    if (handler === handlerToRegister) handler = null;
  };
}
export function workspaceDrag() {
  return handler;
}

// RightPanel's sorting sensor constrains deltas to its strip. The workspace needs the raw pointer.
export function trackPanelDrag(event: Event, ref: ScopedThreadRef, surfaceId: string) {
  if (!handler || !(event instanceof PointerEvent)) return null;
  const drag = { source: "panel", ref, surfaceId } as const;
  let point = { x: event.clientX, y: event.clientY };
  const move = (next: PointerEvent) => {
    if (next.pointerId !== event.pointerId) return;
    point = { x: next.clientX, y: next.clientY };
    handler?.move(drag, point);
  };
  const controller = new AbortController();
  for (const name of ["pointermove", "pointerup"] as const) {
    document.addEventListener(name, move, { capture: true, signal: controller.signal });
  }
  return (commit: boolean) => {
    controller.abort();
    const consumed = commit && handler?.drop(drag, point);
    handler?.cancel();
    return consumed;
  };
}

export interface SplitControls {
  readonly slot: HTMLDivElement | null;
  readonly maximized: boolean;
  readonly toggleMaximized: () => void;
  readonly ownsPanel: boolean;
  readonly ownsTerminal: boolean;
  readonly claim: (area: "panel" | "terminal") => void;
}

export const WorkspacePanelContext = createContext<{
  readonly surfaceId: string | null;
  readonly split: SplitControls | null;
  readonly docked: (state: ThreadRightPanelState) => ThreadRightPanelState;
} | null>(null);

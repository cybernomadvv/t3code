import { useGT } from "gt-react";
import { useState, type ReactNode } from "react";
import { useStableCallback } from "~/hooks/useStableCallback";
import { observeResize } from "~/lib/observeResize";
import { cn } from "~/lib/utils";
import { replaceNode, type Layout, type Pane, type Split } from "./workspaceTabsStore";

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Frame {
  rect: Rect;
  node: Layout;
  path: string;
}
function minimum(node: Layout, axis: Split["axis"]): number {
  if (node.kind === "pane") return axis === "x" ? 280 : 180;
  const a = minimum(node.first, axis);
  const b = minimum(node.second, axis);
  return node.axis === axis ? a + b : Math.max(a, b);
}
function clampRatio(node: Split, size: number, ratio: number) {
  const a = minimum(node.first, node.axis);
  const b = minimum(node.second, node.axis);
  if (size <= a + b) return a / (a + b);
  return Math.min(1 - b / size, Math.max(a / size, ratio));
}
// Flat keyed siblings keep editors mounted when their parent splits or collapses.
function frames(node: Layout, rect: Rect, path: string, width: number, height: number): Frame[] {
  if (node.kind === "pane") return [{ node, rect, path }];
  const horizontal = node.axis === "x";
  const length = horizontal ? rect.width : rect.height;
  const start = length * clampRatio(node, length * (horizontal ? width : height), node.ratio);
  const first = horizontal ? { ...rect, width: start } : { ...rect, height: start };
  const second = horizontal
    ? { ...rect, x: rect.x + start, width: length - start }
    : { ...rect, y: rect.y + start, height: length - start };
  return [
    ...frames(node.first, first, path + "a", width, height),
    { node, rect, path },
    ...frames(node.second, second, path + "b", width, height),
  ];
}
function box(rect: Rect) {
  return {
    left: `${100 * rect.x}%`,
    top: `${100 * rect.y}%`,
    width: `${100 * rect.width}%`,
    height: `${100 * rect.height}%`,
  };
}
export function WorkspaceLayout({
  root,
  onChange,
  contents,
  maximized,
}: {
  root: Layout;
  maximized: string | null;
  onChange: (next: Layout) => void;
  contents: ReadonlyMap<Pane, ReactNode>;
}) {
  const gt = useGT();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [resizing, setResizing] = useState(false);
  const observe = useStableCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    return observeResize(element, ([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      );
    });
  });
  const items = frames(root, { x: 0, y: 0, width: 1, height: 1 }, "", size.width, size.height);
  const transition =
    !resizing &&
    "motion-safe:transition-[left,top,width,height,opacity,scale] motion-safe:duration-200 motion-safe:ease-out";
  return (
    <div
      ref={root.kind === "split" ? observe : null}
      className={cn(
        "relative min-h-0 min-w-0 flex-1 overflow-hidden bg-background",
        resizing && "select-none [&_iframe]:pointer-events-none",
      )}
    >
      {items.map(({ node, rect, path }) => {
        if (node.kind === "pane")
          return (
            <div
              key={node.id}
              inert={!!maximized && maximized !== node.id}
              data-workspace-expanded={maximized === node.id || undefined}
              data-workspace-left={(!rect.x && !rect.y) || maximized === node.id || undefined}
              data-workspace-right={
                (!rect.y && rect.x + rect.width >= 0.99999) || maximized === node.id || undefined
              }
              style={maximized === node.id ? box({ x: 0, y: 0, width: 1, height: 1 }) : box(rect)}
              className={cn(
                "absolute flex min-h-0 min-w-0 flex-col overflow-hidden",
                maximized && maximized !== node.id && "invisible pointer-events-none",
                transition,
                root.kind === "split" &&
                  !resizing &&
                  "motion-safe:starting:scale-95 motion-safe:starting:opacity-0",
              )}
            >
              {contents.get(node)}
            </div>
          );
        if (maximized) return null;
        const horizontal = node.axis === "x";
        const length = horizontal ? rect.width * size.width : rect.height * size.height;
        const ratio = clampRatio(node, length, node.ratio);
        const position = horizontal
          ? { ...box(rect), left: `${(rect.x + rect.width * ratio) * 100}%`, width: undefined }
          : { ...box(rect), top: `${(rect.y + rect.height * ratio) * 100}%`, height: undefined };
        const update = (value: number) =>
          onChange(replaceNode(root, node, { ...node, ratio: clampRatio(node, length, value) })!);
        return (
          <button
            type="button"
            key={`split-${path}`}
            aria-label={gt`Resize panes`}
            style={position}
            className={cn(
              "absolute z-20 touch-none after:absolute after:bg-border hover:after:bg-primary focus-visible:after:bg-primary active:after:bg-primary",
              transition,
              horizontal
                ? "w-2 -translate-x-1/2 cursor-col-resize after:inset-y-0 after:left-1/2 after:w-px hover:after:w-0.5"
                : "h-2 -translate-y-1/2 cursor-row-resize after:inset-x-0 after:top-1/2 after:h-px hover:after:h-0.5",
            )}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              setResizing(true);
            }}
            onLostPointerCapture={() => setResizing(false)}
            onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const parent = event.currentTarget.parentElement!.getBoundingClientRect();
              const offset = horizontal
                ? event.clientX - parent.left - rect.x * parent.width
                : event.clientY - parent.top - rect.y * parent.height;
              update(offset / length);
            }}
            onKeyDown={(event) => {
              const direction =
                event.key === (horizontal ? "ArrowLeft" : "ArrowUp")
                  ? -1
                  : event.key === (horizontal ? "ArrowRight" : "ArrowDown")
                    ? 1
                    : 0;
              if (direction) {
                event.preventDefault();
                update(ratio + direction * 0.05);
              }
            }}
          />
        );
      })}
    </div>
  );
}

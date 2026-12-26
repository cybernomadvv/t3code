import {
  parseScopedThreadKey,
  scopedThreadKey,
  scopeThreadRef,
} from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ThreadRightPanelState } from "~/rightPanelStore";
import type { ThreadRouteTarget } from "~/threadRoutes";

const STORAGE_KEY = "t3code:workspace-tabs:v2";
export const MAX_PANES = 4;
export type Zone = "left" | "right" | "top" | "bottom" | "center";
export interface WorkspaceTab {
  readonly id: string;
  readonly ref: ScopedThreadRef;
  readonly surfaceId: string | null;
}
export interface Pane {
  readonly kind: "pane";
  readonly id: string;
  readonly tabs: readonly WorkspaceTab[];
  readonly selected: string | null;
  readonly temporary: ThreadRouteTarget | null;
}
export interface Split {
  readonly kind: "split";
  readonly axis: "x" | "y";
  readonly ratio: number;
  readonly first: Layout;
  readonly second: Layout;
}
export type Layout = Pane | Split;
export interface Workspace {
  readonly root: Layout;
  readonly active: string;
}
export function workspaceTab(ref: ScopedThreadRef, surfaceId: string | null = null): WorkspaceTab {
  return { id: JSON.stringify([scopedThreadKey(ref), surfaceId]), ref, surfaceId };
}
export function hasContent(
  shell: Pick<
    EnvironmentThreadShell,
    "title" | "latestUserMessageAt" | "latestRun" | "deletedAt" | "archivedAt"
  > | null,
) {
  const title = shell?.title.trim();
  return (
    !!shell &&
    !!title &&
    !/^new thread$/i.test(title) &&
    shell.deletedAt == null &&
    shell.archivedAt == null &&
    (shell.latestUserMessageAt != null || shell.latestRun != null)
  );
}
export function emptyWorkspace(): Workspace {
  return {
    active: "0",
    root: { kind: "pane", id: "0", tabs: [], selected: null, temporary: null },
  };
}
export function leaves(root: Layout): Pane[] {
  return root.kind === "pane" ? [root] : [...leaves(root.first), ...leaves(root.second)];
}
export function activePane(state: Workspace) {
  return leaves(state.root).find((item) => item.id === state.active)!;
}
export function selection(pane: Pane) {
  return pane.tabs.find((tab) => tab.id === pane.selected);
}
export function replaceNode(root: Layout, node: Layout, next: Layout | null): Layout | null {
  if (root === node) return next;
  if (root.kind === "pane") return root;
  const first = replaceNode(root.first, node, next);
  const second = replaceNode(root.second, node, next);
  if (!first || !second) return first ?? second;
  return first === root.first && second === root.second ? root : { ...root, first, second };
}
export function focus(state: Workspace, pane: Pane, tab?: WorkspaceTab): Workspace {
  if (!tab || (pane.selected === tab.id && !pane.temporary)) {
    return state.active === pane.id ? state : { ...state, active: pane.id };
  }
  const next = { ...pane, selected: tab.id, temporary: null };
  return { active: pane.id, root: replaceNode(state.root, pane, next)! };
}
export function followRoute(
  state: Workspace,
  target: ThreadRouteTarget,
  eligible: boolean,
  surfaceKey?: string,
): Workspace {
  const pane = activePane(state);
  if (surfaceKey) {
    for (const item of leaves(state.root)) {
      const tab = item.tabs.find((candidate) => candidate.id === surfaceKey);
      if (tab) return focus(state, item, tab);
    }
  }
  if (target.kind === "draft") {
    const existing = leaves(state.root).find(
      (item) => item.temporary?.kind === "draft" && item.temporary.draftId === target.draftId,
    );
    if (existing) return focus(state, existing);
  }
  if (target.kind === "draft" || !eligible) {
    return {
      ...state,
      root: replaceNode(state.root, pane, { ...pane, temporary: target, selected: null })!,
    };
  }
  const tab = workspaceTab(target.threadRef);
  const owner = leaves(state.root).find((item) => item.tabs.some((entry) => entry.id === tab.id));
  return owner ? focus(state, owner, tab) : place(state, tab, pane.id, "center");
}
export function removeTabs(state: Workspace, pane: Pane, ids: ReadonlySet<string>): Workspace {
  const tabs = pane.tabs.filter((item) => !ids.has(item.id));
  if (tabs.length === pane.tabs.length) return state;
  const index = pane.tabs.findIndex((item) => item.id === pane.selected);
  const selected =
    pane.selected && ids.has(pane.selected)
      ? (tabs[Math.min(index, tabs.length - 1)]?.id ?? null)
      : pane.selected;
  const replacement = tabs.length ? { ...pane, tabs, selected } : null;
  const root = replaceNode(state.root, pane, replacement);
  if (!root) return emptyWorkspace();
  const remaining = leaves(root);
  const active = remaining.some((item) => item.id === state.active)
    ? state.active
    : remaining[0]!.id;
  return { root, active };
}
export function place(
  state: Workspace,
  tab: WorkspaceTab,
  target: string,
  zone: Zone,
  over?: string,
): Workspace {
  const panes = leaves(state.root);
  const destination = panes.find((pane) => pane.id === target);
  if (!destination) return state;
  const source = panes.find((pane) => pane.tabs.some((item) => item.id === tab.id));
  const split =
    zone !== "center" &&
    panes.length < MAX_PANES &&
    (destination.tabs.length > (destination === source ? 1 : 0) || destination.temporary !== null);
  if (destination === source && !split) {
    if (!over || over === tab.id) return focus(state, destination, tab);
    const tabs = destination.tabs.filter((item) => item.id !== tab.id);
    const index = destination.tabs.findIndex((item) => item.id === over);
    tabs.splice(index < 0 ? tabs.length : index, 0, tab);
    return { ...state, root: replaceNode(state.root, destination, { ...destination, tabs })! };
  }
  const without =
    source === destination && source.temporary && source.tabs.length === 1
      ? {
          ...state,
          root: replaceNode(state.root, source, { ...source, tabs: [], selected: null })!,
        }
      : source
        ? removeTabs(state, source, new Set([tab.id]))
        : state;
  const pane = leaves(without.root).find((item) => item.id === target)!;
  if (!split) {
    const tabs = [...pane.tabs];
    const index = tabs.findIndex((item) => item.id === over);
    tabs.splice(index < 0 ? tabs.length : index, 0, tab);
    return {
      active: target,
      root: replaceNode(without.root, pane, { ...pane, tabs, selected: tab.id, temporary: null })!,
    };
  }
  const id = String(
    Array.from({ length: MAX_PANES }, (_, i) => i).find(
      (i) => !panes.some((p) => p.id === String(i)),
    ),
  );
  const added: Pane = { kind: "pane", id, tabs: [tab], selected: tab.id, temporary: null };
  const before = zone === "left" || zone === "top";
  return {
    active: id,
    root: replaceNode(without.root, pane, {
      kind: "split",
      axis: zone === "left" || zone === "right" ? "x" : "y",
      ratio: 0.5,
      first: before ? added : pane,
      second: before ? pane : added,
    })!,
  };
}
export function dropZone(x: number, y: number, count: number): Zone {
  if (count >= MAX_PANES) return "center";
  const nearest = Math.min(x, 1 - x, y, 1 - y);
  if (nearest > 0.25) return "center";
  return nearest === x ? "left" : nearest === 1 - x ? "right" : nearest === y ? "top" : "bottom";
}

// RightPanel keeps ownership of live sessions, pending file edits and close handlers while undocked.
export function dockedPanel(panel: ThreadRightPanelState, detached: readonly string[]) {
  if (!detached.length) return panel;
  const surfaces = panel.surfaces.filter((surface) => !detached.includes(surface.id));
  if (surfaces.length === panel.surfaces.length) return panel;
  const activeSurfaceId =
    surfaces.find((item) => item.id === panel.activeSurfaceId)?.id ?? surfaces[0]?.id ?? null;
  return { ...panel, surfaces, activeSurfaceId };
}

export function saveWorkspace(state: Workspace) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state, (key, value) => (key === "temporary" ? null : value)),
    );
  } catch {
    /* Storage can be unavailable in private windows. */
  }
}
export function loadWorkspace(): Workspace {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const old = JSON.parse(localStorage.getItem("t3code:workspace-tabs:v1") ?? "null");
      let state = emptyWorkspace();
      for (const entry of old?.tabs ?? []) {
        if (
          entry?.kind === "thread" &&
          typeof entry.environmentId === "string" &&
          typeof entry.threadId === "string"
        ) {
          state = place(
            state,
            workspaceTab(
              scopeThreadRef(
                EnvironmentId.make(entry.environmentId),
                ThreadId.make(entry.threadId),
              ),
            ),
            "0",
            "center",
          );
        }
      }
      return state;
    }
    const saved: Workspace = JSON.parse(raw);
    const seen = new Set<string>();
    const paneIds = new Set<string>();
    function read(node: Layout, depth: number): Layout | null {
      if (depth >= MAX_PANES) throw new Error("Invalid pane depth");
      if (node.kind === "split" && (node.axis === "x" || node.axis === "y")) {
        const first = read(node.first, depth + 1);
        const second = read(node.second, depth + 1);
        if (!first || !second) return first ?? second;
        return {
          kind: "split",
          axis: node.axis,
          ratio: node.ratio > 0 && node.ratio < 1 ? Number(node.ratio) : 0.5,
          first,
          second,
        };
      }
      if (node.kind !== "pane" || !/^[0-3]$/.test(node.id) || paneIds.has(node.id))
        throw new Error("Invalid pane");
      paneIds.add(node.id);
      const tabs: WorkspaceTab[] = [];
      for (const item of node.tabs) {
        const [key, surface] = JSON.parse(item.id);
        const ref = typeof key === "string" ? parseScopedThreadKey(key) : null;
        if (!ref || !(surface === null || typeof surface === "string")) continue;
        const tab = workspaceTab(ref, surface);
        if (!seen.has(tab.id)) tabs.push(tab);
        seen.add(tab.id);
      }
      if (!tabs.length) return null;
      return {
        kind: "pane",
        id: node.id,
        tabs,
        selected: tabs.find((item) => item.id === node.selected)?.id ?? tabs[0]!.id,
        temporary: null,
      };
    }
    const root = read(saved.root, 0);
    if (root)
      return {
        root,
        active: leaves(root).find((pane) => pane.id === saved.active)?.id ?? leaves(root)[0]!.id,
      };
  } catch {
    /* Ignore malformed or unavailable storage. */
  }
  return emptyWorkspace();
}

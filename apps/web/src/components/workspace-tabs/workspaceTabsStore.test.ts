import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { describe, expect, it } from "vite-plus/test";
import type { DraftId } from "~/composerDraftStore";
import type { ThreadRightPanelState } from "~/rightPanelStore";
import {
  activePane,
  dockedPanel,
  dropZone,
  emptyWorkspace,
  focus,
  followRoute,
  hasContent,
  leaves,
  place,
  removeTabs,
  selection,
  workspaceTab,
} from "./workspaceTabsStore";

const thread = (id: string) =>
  workspaceTab(scopeThreadRef(EnvironmentId.make("local"), ThreadId.make(id)));
const a = thread("a");
const b = thread("b");
const c = thread("c");
const d = thread("d");
const initial = place(emptyWorkspace(), a, "0", "center");

describe("workspace tabs", () => {
  it("reuses the layout on route acknowledgement and focus-only changes", () => {
    const split = place(initial, b, "0", "right");
    const selected = focus(split, leaves(split.root)[0]!, a);
    expect(selected.active).toBe("0");
    expect(selected.root).toBe(split.root);
    expect(followRoute(selected, { kind: "server", threadRef: a.ref }, true)).toBe(selected);
    const file = workspaceTab(a.ref, "file");
    const opened = place(selected, file, "0", "center");
    expect(followRoute(opened, { kind: "server", threadRef: a.ref }, true, file.id)).toBe(opened);
    expect(selection(activePane(focus(opened, activePane(opened), a)))).toBe(a);
  });
  it("never opens a draft, empty server thread or placeholder title as a tab, then follows the first message", () => {
    const empty = {
      title: "Renamed",
      latestUserMessageAt: null,
      latestRun: null,
      deletedAt: null,
      archivedAt: null,
    };
    const sent = { ...empty, latestUserMessageAt: "2026-11-30T12:00:00Z" };
    expect(hasContent(null)).toBe(false);
    expect(hasContent(empty)).toBe(false);
    expect(hasContent({ ...sent, title: "New Thread" })).toBe(false);
    expect(hasContent({ ...sent, title: "  " })).toBe(false);
    const draft = followRoute(initial, { kind: "draft", draftId: "draft-1" as DraftId }, false);
    expect(selection(activePane(draft))).toBeUndefined();
    expect(activePane(draft).tabs).toEqual([a]);
    const server = { kind: "server", threadRef: b.ref } as const;
    const pending = followRoute(draft, server, hasContent(empty));
    expect(activePane(pending).tabs).toEqual([a]);
    const confirmed = followRoute(pending, server, hasContent(sent));
    expect(activePane(confirmed).tabs).toEqual([a, b]);
    expect(selection(activePane(confirmed))).toEqual(b);
  });
  it("collapses a pane after closing its last tab while a project draft is visible", () => {
    const split = place(initial, b, "0", "right");
    const target = { kind: "draft", draftId: "project-draft" as DraftId } as const;
    const draft = followRoute(split, target, false);
    const other = focus(draft, leaves(draft.root)[0]!);
    const reused = followRoute(other, target, false);
    expect(leaves(reused.root).filter((pane) => pane.temporary)).toHaveLength(1);
    expect(removeTabs(reused, activePane(reused), new Set([b.id]))).toEqual(initial);
  });
  it("splits nested panes on both axes, caps at four before moving, then collapses empty siblings", () => {
    let state = place(initial, b, "0", "right");
    state = place(state, c, "1", "bottom");
    state = place(state, d, "0", "top");
    expect(state.root).toMatchObject({ axis: "x", first: { axis: "y" }, second: { axis: "y" } });
    expect(leaves(state.root).map(selection)).toEqual([d, a, b, c]);
    const fifth = thread("e");
    state = place(state, fifth, "1", "left");
    expect(leaves(state.root)).toHaveLength(4);
    expect(activePane(state).tabs).toEqual([b, fifth]);
    state = place(state, d, "1", "right");
    expect(leaves(state.root)).toHaveLength(3);
    expect(activePane(state).tabs).toEqual([b, fifth, d]);
    for (const pane of leaves(state.root))
      state = removeTabs(state, pane, new Set(pane.tabs.map((item) => item.id)));
    expect(state).toEqual(emptyWorkspace());
  });
  it("sorts locally, splits a tab out of its own pane, follows sidebar focus and merges without duplicates", () => {
    let state = place(initial, b, "0", "center");
    state = place(state, a, "0", "center", b.id);
    expect(activePane(state).tabs).toEqual([b, a]);
    state = place(state, a, "0", "left");
    expect(leaves(state.root).map(selection)).toEqual([a, b]);
    state = followRoute(state, { kind: "server", threadRef: b.ref }, true);
    expect(state.active).toBe("0");
    state = place(state, b, "1", "center");
    expect(leaves(state.root)).toHaveLength(1);
    expect(activePane(state).tabs).toEqual([a, b]);
    expect(selection(activePane(focus(state, activePane(state), a)))).toEqual(a);
  });
  it("retains native panel ownership across detaching, reordering, route updates and docking", () => {
    const panel: ThreadRightPanelState = {
      isOpen: true,
      activeSurfaceId: "diff",
      surfaces: [
        { kind: "diff", id: "diff" },
        { kind: "files", id: "files" },
      ],
    };
    const tab = workspaceTab(a.ref, "diff");
    const split = place(initial, tab, "0", "bottom");
    const projected = dockedPanel(panel, ["diff"]);
    expect(projected.surfaces).toEqual([panel.surfaces[1]]);
    expect(projected.activeSurfaceId).toBe("files");
    const target = { kind: "server", threadRef: a.ref } as const;
    const selected = followRoute(split, target, true, tab.id);
    expect(selection(activePane(selected))).toEqual(tab);
    const back = removeTabs(selected, activePane(selected), new Set([tab.id]));
    expect(back).toEqual(initial);
    expect(dockedPanel(panel, [])).toBe(panel);
    expect(panel.surfaces).toHaveLength(2);
  });
  it("uses the nearest edge unless the workspace has reached its pane limit", () => {
    expect(
      [
        [0, 0.4],
        [1, 0.7],
        [0.45, 0],
        [0.7, 1],
        [0.5, 0.5],
      ].map(([x, y]) => dropZone(x!, y!, 2)),
    ).toEqual(["left", "right", "top", "bottom", "center"]);
    expect(dropZone(0, 0.5, 4)).toBe("center");
  });
});

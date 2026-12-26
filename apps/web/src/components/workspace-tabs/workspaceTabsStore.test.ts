import { describe, expect, it } from "vite-plus/test";
import { useWorkspaceTabsStore, type WorkspaceTab } from "./workspaceTabsStore";

describe("useWorkspaceTabsStore", () => {
  const tabA: WorkspaceTab = {
    id: "thread:env1:t1",
    kind: "thread",
    environmentId: "env1",
    threadId: "t1",
    title: "Thread A",
    path: "/env1/t1",
  };
  const tabB: WorkspaceTab = {
    id: "thread:env1:t2",
    kind: "thread",
    environmentId: "env1",
    threadId: "t2",
    title: "Thread B",
    path: "/env1/t2",
  };
  const tabNotes: WorkspaceTab = {
    id: "notes",
    kind: "notes",
    title: "Markdown Notes",
    path: "/notes",
  };

  it("opens, reorders, updates titles, and closes tabs cleanly", () => {
    const store = useWorkspaceTabsStore.getState();
    store.openOrActivateTab(tabA);
    store.openOrActivateTab(tabB);
    store.openOrActivateTab(tabNotes);

    expect(useWorkspaceTabsStore.getState().tabs.map((tab) => tab.id)).toEqual([
      tabA.id,
      tabB.id,
      tabNotes.id,
    ]);
    expect(useWorkspaceTabsStore.getState().activeTabId).toBe(tabNotes.id);

    useWorkspaceTabsStore.getState().reorderTabs(tabNotes.id, tabA.id);
    expect(useWorkspaceTabsStore.getState().tabs.map((tab) => tab.id)).toEqual([
      tabNotes.id,
      tabA.id,
      tabB.id,
    ]);

    useWorkspaceTabsStore.getState().updateTabTitle(tabA.id, "Renamed A");
    expect(useWorkspaceTabsStore.getState().tabs.find((tab) => tab.id === tabA.id)?.title).toBe(
      "Renamed A",
    );

    const nextPath = useWorkspaceTabsStore.getState().closeTab(tabNotes.id);
    expect(nextPath).toBe(tabA.path);
    expect(useWorkspaceTabsStore.getState().activeTabId).toBe(tabA.id);

    useWorkspaceTabsStore.getState().closeOtherTabs(tabA.id);
    expect(useWorkspaceTabsStore.getState().tabs).toHaveLength(1);
  });
});

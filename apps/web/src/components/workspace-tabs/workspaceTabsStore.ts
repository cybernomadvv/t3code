import { create } from "zustand";
import { reorderById } from "~/components/markdown-notes/markdownNotesStore";

export const WORKSPACE_TABS_STORAGE_KEY = "t3code:workspace-tabs:v1";

export type WorkspaceTab =
  | {
      readonly id: `thread:${string}:${string}`;
      readonly kind: "thread";
      readonly environmentId: string;
      readonly threadId: string;
      readonly title: string;
      readonly path: string;
    }
  | {
      readonly id: `draft:${string}`;
      readonly kind: "draft";
      readonly draftId: string;
      readonly title: string;
      readonly path: string;
    }
  | {
      readonly id: "notes";
      readonly kind: "notes";
      readonly title: string;
      readonly path: "/notes";
    };

interface PersistedWorkspaceTabs {
  readonly tabs: readonly WorkspaceTab[];
  readonly activeTabId: string | null;
}

function getWindowStorage(): Storage | null {
  return typeof window !== "undefined" && window.localStorage !== undefined
    ? window.localStorage
    : null;
}

function isValidTab(entry: unknown): entry is WorkspaceTab {
  if (entry === null || typeof entry !== "object") return false;
  const record = entry as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    typeof record.title !== "string" ||
    typeof record.path !== "string"
  ) {
    return false;
  }
  if (record.kind === "notes") return record.id === "notes" && record.path === "/notes";
  if (record.kind === "draft") return typeof record.draftId === "string";
  if (record.kind === "thread") {
    return typeof record.environmentId === "string" && typeof record.threadId === "string";
  }
  return false;
}

function readPersistedState(): PersistedWorkspaceTabs {
  try {
    const raw = getWindowStorage()?.getItem(WORKSPACE_TABS_STORAGE_KEY);
    if (!raw) return { tabs: [], activeTabId: null };
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { tabs: [], activeTabId: null };
    }
    const record = parsed as Record<string, unknown>;
    const tabs = Array.isArray(record.tabs) ? record.tabs.filter(isValidTab) : [];
    const activeTabId =
      typeof record.activeTabId === "string" && tabs.some((tab) => tab.id === record.activeTabId)
        ? record.activeTabId
        : (tabs[0]?.id ?? null);
    return { tabs, activeTabId };
  } catch {
    return { tabs: [], activeTabId: null };
  }
}

function persistState(state: PersistedWorkspaceTabs): void {
  try {
    getWindowStorage()?.setItem(WORKSPACE_TABS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

interface WorkspaceTabsStoreState {
  readonly tabs: readonly WorkspaceTab[];
  readonly activeTabId: string | null;
  readonly openOrActivateTab: (tab: WorkspaceTab) => void;
  readonly updateTabTitle: (tabId: string, title: string) => void;
  /** Closes a tab and returns the path to navigate to if the closed tab was active. */
  readonly closeTab: (tabId: string) => string | null;
  readonly closeOtherTabs: (tabId: string) => void;
  readonly closeTabsToRight: (tabId: string) => void;
  readonly reorderTabs: (activeId: string, overId: string) => void;
}

const initialState = readPersistedState();

export const useWorkspaceTabsStore = create<WorkspaceTabsStoreState>((set, get) => ({
  tabs: initialState.tabs,
  activeTabId: initialState.activeTabId,

  openOrActivateTab: (tab) => {
    const current = get();
    const existingIndex = current.tabs.findIndex((candidate) => candidate.id === tab.id);
    let nextTabs: readonly WorkspaceTab[];
    if (existingIndex === -1) {
      nextTabs = [...current.tabs, tab];
    } else {
      const existing = current.tabs[existingIndex]!;
      if (
        existing.title === tab.title &&
        existing.path === tab.path &&
        current.activeTabId === tab.id
      ) {
        return;
      }
      nextTabs = current.tabs.map((candidate, index) =>
        index === existingIndex ? tab : candidate,
      );
    }
    const nextState = { tabs: nextTabs, activeTabId: tab.id };
    persistState(nextState);
    set(nextState);
  },

  updateTabTitle: (tabId, title) => {
    const current = get();
    const existing = current.tabs.find((tab) => tab.id === tabId);
    if (!existing || existing.title === title) return;
    const nextTabs = current.tabs.map((tab) => (tab.id === tabId ? { ...tab, title } : tab));
    persistState({ tabs: nextTabs, activeTabId: current.activeTabId });
    set({ tabs: nextTabs });
  },

  closeTab: (tabId) => {
    const current = get();
    const index = current.tabs.findIndex((tab) => tab.id === tabId);
    if (index === -1) return null;
    const nextTabs = current.tabs.filter((tab) => tab.id !== tabId);
    const wasActive = current.activeTabId === tabId;
    const neighbor = wasActive ? (nextTabs[Math.min(index, nextTabs.length - 1)] ?? null) : null;
    const nextActiveTabId = wasActive ? (neighbor?.id ?? null) : current.activeTabId;
    const nextState = { tabs: nextTabs, activeTabId: nextActiveTabId };
    persistState(nextState);
    set(nextState);
    if (!wasActive) return null;
    return neighbor?.path ?? "/";
  },

  closeOtherTabs: (tabId) => {
    const current = get();
    const kept = current.tabs.find((tab) => tab.id === tabId);
    if (!kept) return;
    const nextState = { tabs: [kept], activeTabId: kept.id };
    persistState(nextState);
    set(nextState);
  },

  closeTabsToRight: (tabId) => {
    const current = get();
    const index = current.tabs.findIndex((tab) => tab.id === tabId);
    if (index === -1) return;
    const nextTabs = current.tabs.slice(0, index + 1);
    const nextActiveTabId = nextTabs.some((tab) => tab.id === current.activeTabId)
      ? current.activeTabId
      : tabId;
    const nextState = { tabs: nextTabs, activeTabId: nextActiveTabId };
    persistState(nextState);
    set(nextState);
  },

  reorderTabs: (activeId, overId) => {
    const current = get();
    const nextTabs = reorderById(current.tabs, activeId, overId);
    persistState({ tabs: nextTabs, activeTabId: current.activeTabId });
    set({ tabs: nextTabs });
  },
}));

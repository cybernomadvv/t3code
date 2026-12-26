import { mSource, msg } from "gt-react";
import { create } from "zustand";
import { randomUUID } from "~/lib/utils";

const MARKDOWN_NOTES_STORAGE_KEY = "t3code:markdown-notes:v1";

export type MarkdownEditorViewMode = "edit" | "split" | "preview";

export interface MarkdownNote {
  readonly id: string;
  readonly title: string;
  readonly content: string;
  readonly savePath?: string;
  readonly updatedAt: number;
}

export function sanitizeNoteFileName(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/\.+$/, "");
  const base = cleaned.length > 0 ? cleaned : "note";
  return /\.md$/i.test(base) ? base : `${base}.md`;
}

interface PersistedMarkdownNotes {
  readonly notes: readonly MarkdownNote[];
  readonly activeNoteId: string | null;
  readonly viewMode: MarkdownEditorViewMode;
}

const DEFAULT_NOTE_CONTENT = `# Scratchpad

Use this Markdown editor to keep notes, checklists, or snippets alongside your threads.

- [ ] Drag note tabs to reorder them
- [ ] Switch between **Edit**, **Split**, and **Preview**
`;

function getWindowStorage(): Storage | null {
  return typeof window !== "undefined" && window.localStorage !== undefined
    ? window.localStorage
    : null;
}

function isViewMode(value: unknown): value is MarkdownEditorViewMode {
  return value === "edit" || value === "split" || value === "preview";
}

function createDefaultNote(index = 1, content = ""): MarkdownNote {
  return {
    id: randomUUID(),
    title: mSource(msg`Note ${{ index }}`),
    content,
    updatedAt: Date.now(),
  };
}

export function reorderById<T extends { readonly id: string }>(
  items: readonly T[],
  activeId: string,
  overId: string,
): T[] {
  if (activeId === overId) return [...items];
  const fromIndex = items.findIndex((item) => item.id === activeId);
  const toIndex = items.findIndex((item) => item.id === overId);
  if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  if (moved === undefined) return [...items];
  next.splice(toIndex, 0, moved);
  return next;
}

function readPersistedState(): PersistedMarkdownNotes {
  try {
    const raw = getWindowStorage()?.getItem(MARKDOWN_NOTES_STORAGE_KEY);
    if (!raw) {
      const starter = createDefaultNote(1, DEFAULT_NOTE_CONTENT);
      return { notes: [starter], activeNoteId: starter.id, viewMode: "split" };
    }
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      const starter = createDefaultNote(1, DEFAULT_NOTE_CONTENT);
      return { notes: [starter], activeNoteId: starter.id, viewMode: "split" };
    }
    const record = parsed as Record<string, unknown>;
    const notes = Array.isArray(record.notes)
      ? record.notes
          .filter(
            (entry): entry is MarkdownNote =>
              entry !== null &&
              typeof entry === "object" &&
              typeof (entry as Record<string, unknown>).id === "string" &&
              typeof (entry as Record<string, unknown>).title === "string" &&
              typeof (entry as Record<string, unknown>).content === "string" &&
              typeof (entry as Record<string, unknown>).updatedAt === "number",
          )
          .map((entry) => {
            const rawPath = entry.savePath;
            return typeof rawPath === "string" && rawPath.trim().length > 0
              ? { ...entry, savePath: rawPath.trim() }
              : {
                  id: entry.id,
                  title: entry.title,
                  content: entry.content,
                  updatedAt: entry.updatedAt,
                };
          })
      : [];
    const safeNotes = notes.length > 0 ? notes : [createDefaultNote(1, "")];
    const activeNoteId =
      typeof record.activeNoteId === "string" &&
      safeNotes.some((note) => note.id === record.activeNoteId)
        ? record.activeNoteId
        : (safeNotes[0]?.id ?? null);
    const viewMode = isViewMode(record.viewMode) ? record.viewMode : "split";
    return { notes: safeNotes, activeNoteId, viewMode };
  } catch {
    const starter = createDefaultNote(1, DEFAULT_NOTE_CONTENT);
    return { notes: [starter], activeNoteId: starter.id, viewMode: "split" };
  }
}

function persistState(state: PersistedMarkdownNotes): void {
  try {
    getWindowStorage()?.setItem(MARKDOWN_NOTES_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

interface MarkdownNotesStoreState {
  readonly notes: readonly MarkdownNote[];
  readonly activeNoteId: string | null;
  readonly viewMode: MarkdownEditorViewMode;
  readonly createNote: (initial?: {
    title?: string;
    content?: string;
    savePath?: string;
  }) => MarkdownNote;
  readonly selectNote: (noteId: string) => void;
  readonly updateNote: (
    noteId: string,
    patch: { title?: string; content?: string; savePath?: string | null },
  ) => void;
  readonly closeNote: (noteId: string) => void;
  readonly closeOtherNotes: (noteId: string) => void;
  readonly closeNotesToRight: (noteId: string) => void;
  readonly duplicateNote: (noteId: string) => MarkdownNote | null;
  readonly reorderNotes: (activeId: string, overId: string) => void;
  readonly setViewMode: (viewMode: MarkdownEditorViewMode) => void;
}

const initialState = readPersistedState();

export const useMarkdownNotesStore = create<MarkdownNotesStoreState>((set, get) => ({
  notes: initialState.notes,
  activeNoteId: initialState.activeNoteId,
  viewMode: initialState.viewMode,

  createNote: (initial) => {
    const current = get();
    const trimmedSavePath = initial?.savePath?.trim();
    const note: MarkdownNote = {
      id: randomUUID(),
      title: initial?.title?.trim() || mSource(msg`Note ${{ index: current.notes.length + 1 }}`),
      content: initial?.content ?? "",
      ...(trimmedSavePath ? { savePath: trimmedSavePath } : {}),
      updatedAt: Date.now(),
    };
    const nextNotes = [...current.notes, note];
    const nextState = {
      notes: nextNotes,
      activeNoteId: note.id,
      viewMode: current.viewMode,
    };
    persistState(nextState);
    set(nextState);
    return note;
  },

  selectNote: (noteId) => {
    const current = get();
    if (current.activeNoteId === noteId) return;
    if (!current.notes.some((note) => note.id === noteId)) return;
    const nextState = {
      notes: current.notes,
      activeNoteId: noteId,
      viewMode: current.viewMode,
    };
    persistState(nextState);
    set({ activeNoteId: noteId });
  },

  updateNote: (noteId, patch) => {
    const current = get();
    const nextNotes = current.notes.map((note) => {
      if (note.id !== noteId) return note;
      const nextSavePath =
        patch.savePath === undefined
          ? note.savePath
          : patch.savePath === null || patch.savePath.trim().length === 0
            ? undefined
            : patch.savePath.trim();
      return {
        id: note.id,
        title: patch.title !== undefined ? patch.title : note.title,
        content: patch.content !== undefined ? patch.content : note.content,
        ...(nextSavePath !== undefined ? { savePath: nextSavePath } : {}),
        updatedAt: Date.now(),
      };
    });
    const nextState = {
      notes: nextNotes,
      activeNoteId: current.activeNoteId,
      viewMode: current.viewMode,
    };
    persistState(nextState);
    set({ notes: nextNotes });
  },

  closeNote: (noteId) => {
    const current = get();
    const index = current.notes.findIndex((note) => note.id === noteId);
    if (index === -1) return;
    let nextNotes = current.notes.filter((note) => note.id !== noteId);
    if (nextNotes.length === 0) {
      nextNotes = [createDefaultNote(1, "")];
    }
    const nextActiveId =
      current.activeNoteId === noteId
        ? (nextNotes[Math.min(index, nextNotes.length - 1)]?.id ?? nextNotes[0]?.id ?? null)
        : current.activeNoteId;
    const nextState = {
      notes: nextNotes,
      activeNoteId: nextActiveId,
      viewMode: current.viewMode,
    };
    persistState(nextState);
    set({ notes: nextNotes, activeNoteId: nextActiveId });
  },

  closeOtherNotes: (noteId) => {
    const current = get();
    const kept = current.notes.find((note) => note.id === noteId);
    if (!kept) return;
    const nextState = {
      notes: [kept],
      activeNoteId: kept.id,
      viewMode: current.viewMode,
    };
    persistState(nextState);
    set({ notes: [kept], activeNoteId: kept.id });
  },

  closeNotesToRight: (noteId) => {
    const current = get();
    const index = current.notes.findIndex((note) => note.id === noteId);
    if (index === -1) return;
    const nextNotes = current.notes.slice(0, index + 1);
    const nextActiveId = nextNotes.some((note) => note.id === current.activeNoteId)
      ? current.activeNoteId
      : noteId;
    const nextState = {
      notes: nextNotes,
      activeNoteId: nextActiveId,
      viewMode: current.viewMode,
    };
    persistState(nextState);
    set({ notes: nextNotes, activeNoteId: nextActiveId });
  },

  duplicateNote: (noteId) => {
    const current = get();
    const source = current.notes.find((note) => note.id === noteId);
    if (!source) return null;
    const index = current.notes.indexOf(source);
    const copy: MarkdownNote = {
      id: randomUUID(),
      title: mSource(msg`${{ title: source.title }} (Copy)`),
      content: source.content,
      ...(source.savePath ? { savePath: source.savePath } : {}),
      updatedAt: Date.now(),
    };
    const nextNotes = [
      ...current.notes.slice(0, index + 1),
      copy,
      ...current.notes.slice(index + 1),
    ];
    const nextState = {
      notes: nextNotes,
      activeNoteId: copy.id,
      viewMode: current.viewMode,
    };
    persistState(nextState);
    set({ notes: nextNotes, activeNoteId: copy.id });
    return copy;
  },

  reorderNotes: (activeId, overId) => {
    const current = get();
    const nextNotes = reorderById(current.notes, activeId, overId);
    const nextState = {
      notes: nextNotes,
      activeNoteId: current.activeNoteId,
      viewMode: current.viewMode,
    };
    persistState(nextState);
    set({ notes: nextNotes });
  },

  setViewMode: (viewMode) => {
    const current = get();
    if (current.viewMode === viewMode) return;
    const nextState = {
      notes: current.notes,
      activeNoteId: current.activeNoteId,
      viewMode,
    };
    persistState(nextState);
    set({ viewMode });
  },
}));

import { describe, expect, it } from "vite-plus/test";
import { reorderById, useMarkdownNotesStore } from "./markdownNotesStore";

describe("reorderById", () => {
  it("moves an item to the target position without mutating the source array", () => {
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    expect(reorderById(items, "a", "c").map((item) => item.id)).toEqual(["b", "c", "a", "d"]);
    expect(reorderById(items, "d", "b").map((item) => item.id)).toEqual(["a", "d", "b", "c"]);
    expect(items.map((item) => item.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("returns a shallow copy when ids are identical or missing", () => {
    const items = [{ id: "a" }, { id: "b" }];
    expect(reorderById(items, "a", "a").map((item) => item.id)).toEqual(["a", "b"]);
    expect(reorderById(items, "missing", "b").map((item) => item.id)).toEqual(["a", "b"]);
  });
});

describe("useMarkdownNotesStore", () => {
  it("creates, updates, reorders, duplicates, and closes notes cleanly", () => {
    const store = useMarkdownNotesStore.getState();
    const first = store.createNote({ title: "First", content: "hello" });
    const second = store.createNote({ title: "Second", content: "world" });

    useMarkdownNotesStore.getState().updateNote(first.id, { content: "# Updated" });
    expect(
      useMarkdownNotesStore.getState().notes.find((note) => note.id === first.id)?.content,
    ).toBe("# Updated");

    useMarkdownNotesStore.getState().reorderNotes(second.id, first.id);
    const ids = useMarkdownNotesStore.getState().notes.map((note) => note.id);
    expect(ids.indexOf(second.id)).toBeLessThan(ids.indexOf(first.id));

    const copy = useMarkdownNotesStore.getState().duplicateNote(first.id);
    expect(copy?.title).toBe("First (Copy)");
    expect(copy?.content).toBe("# Updated");

    useMarkdownNotesStore.getState().closeOtherNotes(first.id);
    expect(useMarkdownNotesStore.getState().notes).toHaveLength(1);
    expect(useMarkdownNotesStore.getState().activeNoteId).toBe(first.id);
  });
});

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
import {
  Bold,
  Check,
  Code,
  Columns2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileText,
  FolderOpen,
  Heading2,
  Italic,
  Link2,
  List,
  ListTodo,
  Pencil,
  Plus,
  Quote,
  Save,
  Upload,
  X,
} from "lucide-react";
import { useAtomValue } from "@effect/atom-react";
import { T, useGT } from "gt-react";
import {
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import ChatMarkdown from "~/components/ChatMarkdown";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "~/components/ui/menu";
import { toastManager } from "~/components/ui/toast";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { isElectron } from "~/env";
import { cn } from "~/lib/utils";
import { primaryEnvironmentIdAtom } from "~/state/primaryEnvironment";
import { projectEnvironment } from "~/state/projects";
import { useAtomCommand } from "~/state/use-atom-command";
import {
  sanitizeNoteFileName,
  useMarkdownNotesStore,
  type MarkdownEditorViewMode,
  type MarkdownNote,
} from "./markdownNotesStore";

interface SortableNoteTabProps {
  readonly note: MarkdownNote;
  readonly isActive: boolean;
  readonly canClose: boolean;
  readonly hasOtherNotes: boolean;
  readonly hasNotesToRight: boolean;
  readonly onSelect: () => void;
  readonly onClose: () => void;
  readonly onCloseOthers: () => void;
  readonly onCloseToRight: () => void;
  readonly onDuplicate: () => void;
  readonly onRename: (title: string) => void;
  readonly onEditSavePath: () => void;
  readonly onSaveToDisk: () => void;
}

function SortableNoteTab({
  note,
  isActive,
  canClose,
  hasOtherNotes,
  hasNotesToRight,
  onSelect,
  onClose,
  onCloseOthers,
  onCloseToRight,
  onDuplicate,
  onRename,
  onEditSavePath,
  onSaveToDisk,
}: SortableNoteTabProps) {
  const gt = useGT();
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(note.title);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPoint, setMenuPoint] = useState({ x: 0, y: 0 });

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: note.id,
    disabled: editing,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  const startRename = () => {
    setDraftTitle(note.title);
    setEditing(true);
  };

  const commitRename = () => {
    const trimmed = draftTitle.trim();
    if (trimmed.length > 0 && trimmed !== note.title) {
      onRename(trimmed);
    } else {
      setDraftTitle(note.title);
    }
    setEditing(false);
  };

  const handleAuxClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.button === 1 && canClose) {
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
        data-markdown-note-tab={note.id}
        onAuxClick={handleAuxClick}
        onContextMenu={handleContextMenu}
        className={cn(
          "group relative flex h-7 max-w-[180px] min-w-[72px] shrink-0 items-center gap-1.5 rounded-md border px-2 text-xs select-none transition-colors",
          isActive
            ? "border-border/80 bg-background font-medium text-foreground shadow-2xs"
            : "border-transparent bg-transparent text-muted-foreground hover:bg-accent/50 hover:text-foreground",
          isDragging && "z-20 cursor-grabbing opacity-85 shadow-md",
        )}
      >
        <FileText className="size-3.5 shrink-0 opacity-75" />
        {editing ? (
          <input
            type="text"
            value={draftTitle}
            autoFocus
            onChange={(event) => setDraftTitle(event.target.value)}
            onBlur={commitRename}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitRename();
              } else if (event.key === "Escape") {
                setDraftTitle(note.title);
                setEditing(false);
              }
            }}
            className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none"
          />
        ) : (
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left"
            onClick={onSelect}
            onDoubleClick={startRename}
          >
            {note.title || gt`Untitled`}
          </button>
        )}
        {canClose && !editing ? (
          <button
            type="button"
            aria-label={gt`Close note tab`}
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
        ) : null}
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
          <MenuItem
            onClick={() => {
              onSelect();
              startRename();
            }}
          >
            <Pencil className="size-3.5" />
            <span>{gt`Rename`}</span>
          </MenuItem>
          <MenuItem
            onClick={() => {
              onSelect();
              onEditSavePath();
            }}
          >
            <FolderOpen className="size-3.5" />
            <span>{gt`Change save path`}</span>
          </MenuItem>
          <MenuItem
            onClick={() => {
              onSelect();
              onSaveToDisk();
            }}
          >
            <Save className="size-3.5" />
            <span>{gt`Save to file`}</span>
          </MenuItem>
          <MenuItem onClick={onDuplicate}>
            <Copy className="size-3.5" />
            <span>{gt`Duplicate`}</span>
          </MenuItem>
          {canClose || hasOtherNotes || hasNotesToRight ? <MenuSeparator /> : null}
          {canClose ? <MenuItem onClick={onClose}>{gt`Close`}</MenuItem> : null}
          {hasOtherNotes ? (
            <MenuItem onClick={onCloseOthers}>{gt`Close Other Tabs`}</MenuItem>
          ) : null}
          {hasNotesToRight ? (
            <MenuItem onClick={onCloseToRight}>{gt`Close Tabs to the Right`}</MenuItem>
          ) : null}
        </MenuPopup>
      </Menu>
    </>
  );
}

interface MarkdownNotesEditorProps {
  readonly cwd?: string | undefined;
  readonly className?: string;
}

export function MarkdownNotesEditor({ cwd, className }: MarkdownNotesEditorProps) {
  const gt = useGT();
  const notes = useMarkdownNotesStore((state) => state.notes);
  const activeNoteId = useMarkdownNotesStore((state) => state.activeNoteId);
  const viewMode = useMarkdownNotesStore((state) => state.viewMode);
  const createNote = useMarkdownNotesStore((state) => state.createNote);
  const selectNote = useMarkdownNotesStore((state) => state.selectNote);
  const updateNote = useMarkdownNotesStore((state) => state.updateNote);
  const closeNote = useMarkdownNotesStore((state) => state.closeNote);
  const closeOtherNotes = useMarkdownNotesStore((state) => state.closeOtherNotes);
  const closeNotesToRight = useMarkdownNotesStore((state) => state.closeNotesToRight);
  const duplicateNote = useMarkdownNotesStore((state) => state.duplicateNote);
  const reorderNotes = useMarkdownNotesStore((state) => state.reorderNotes);
  const setViewMode = useMarkdownNotesStore((state) => state.setViewMode);

  const primaryEnvironmentId = useAtomValue(primaryEnvironmentIdAtom);
  const writeProjectFile = useAtomCommand(projectEnvironment.writeFile, {
    reportFailure: false,
  });

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [editingPathNoteId, setEditingPathNoteId] = useState<string | null>(null);
  const [draftPath, setDraftPath] = useState("");
  const [saving, setSaving] = useState(false);

  const activeNote = notes.find((note) => note.id === activeNoteId) ?? notes[0] ?? null;

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    reorderNotes(String(active.id), String(over.id));
  };

  const applyWrap = (prefix: string, suffix = prefix, placeholder = "text") => {
    if (!activeNote) return;
    const textarea = textareaRef.current;
    if (!textarea) {
      updateNote(activeNote.id, {
        content: `${activeNote.content}${prefix}${placeholder}${suffix}`,
      });
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = activeNote.content.slice(start, end) || placeholder;
    const nextContent =
      activeNote.content.slice(0, start) +
      prefix +
      selected +
      suffix +
      activeNote.content.slice(end);
    updateNote(activeNote.id, { content: nextContent });
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  };

  const applyLinePrefix = (linePrefix: string) => {
    if (!activeNote) return;
    const textarea = textareaRef.current;
    if (!textarea) {
      updateNote(activeNote.id, {
        content: `${activeNote.content}\n${linePrefix}`,
      });
      return;
    }
    const start = textarea.selectionStart;
    const lineStart = activeNote.content.lastIndexOf("\n", start - 1) + 1;
    const nextContent =
      activeNote.content.slice(0, lineStart) + linePrefix + activeNote.content.slice(lineStart);
    updateNote(activeNote.id, { content: nextContent });
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + linePrefix.length, start + linePrefix.length);
    });
  };

  const handleEditorKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (!activeNote) return;
    if (event.key === "Tab") {
      event.preventDefault();
      const textarea = event.currentTarget;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const nextContent = activeNote.content.slice(0, start) + "  " + activeNote.content.slice(end);
      updateNote(activeNote.id, { content: nextContent });
      requestAnimationFrame(() => {
        textarea.setSelectionRange(start + 2, start + 2);
      });
    }
  };

  const handleCopyMarkdown = () => {
    if (!activeNote) return;
    void navigator.clipboard?.writeText(activeNote.content).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };

  const handleExportMarkdown = () => {
    if (!activeNote) return;
    const filename = sanitizeNoteFileName(activeNote.title);
    const blob = new Blob([activeNote.content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const openPathEditorForNote = (note: MarkdownNote) => {
    setDraftPath(note.savePath ?? cwd ?? "");
    setEditingPathNoteId(note.id);
  };

  const pickSaveFolderForNote = async (note: MarkdownNote) => {
    const pickFolder = window.desktopBridge?.pickFolder;
    if (!pickFolder) {
      openPathEditorForNote(note);
      return;
    }
    const initialPath = note.savePath ?? cwd;
    const picked = await pickFolder(initialPath ? { initialPath } : undefined).catch(() => null);
    if (picked && picked.trim().length > 0) {
      const normalized = picked.trim();
      updateNote(note.id, { savePath: normalized });
      setDraftPath(normalized);
      setEditingPathNoteId(null);
      toastManager.add({
        title: gt`Save path updated`,
        description: normalized,
        timeout: 2000,
      });
    }
  };

  const saveNoteToDisk = async (note: MarkdownNote, overrideDir?: string) => {
    const targetDir = (overrideDir ?? note.savePath ?? "").trim();
    if (!targetDir) {
      openPathEditorForNote(note);
      return;
    }
    if (!primaryEnvironmentId) {
      toastManager.add({
        title: gt`No connected environment`,
        description: gt`Connect to an environment to save Markdown files to disk.`,
        type: "error",
        timeout: 3000,
      });
      return;
    }
    const fileName = sanitizeNoteFileName(note.title);
    setSaving(true);
    try {
      const result = await writeProjectFile({
        environmentId: primaryEnvironmentId,
        input: {
          cwd: targetDir,
          relativePath: fileName,
          contents: note.content,
        },
      });
      if (result._tag === "Success") {
        toastManager.add({
          title: gt`Saved Markdown note`,
          description: `${targetDir}/${fileName}`,
          timeout: 2000,
        });
      } else {
        toastManager.add({
          title: gt`Failed to save Markdown note`,
          description: gt`Check that the target folder exists and is writable.`,
          type: "error",
          timeout: 3500,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void file.text().then((content) => {
      const title = file.name.replace(/\.(md|markdown|txt)$/i, "") || "Imported Note";
      createNote({ title, content });
    });
  };

  const handleTaskListToggle = ({
    markerOffset,
    checked,
  }: {
    markerOffset: number;
    checked: boolean;
  }) => {
    if (!activeNote) return;
    const current = activeNote.content;
    if (markerOffset < 0 || markerOffset >= current.length) return;
    const replacement = checked ? "x" : " ";
    const nextContent =
      current.slice(0, markerOffset) + replacement + current.slice(markerOffset + 1);
    updateNote(activeNote.id, { content: nextContent });
  };

  const lineCount = activeNote
    ? activeNote.content.length === 0
      ? 0
      : activeNote.content.split("\n").length
    : 0;
  const wordCount = activeNote
    ? activeNote.content
        .trim()
        .split(/\s+/)
        .filter((word) => word.length > 0).length
    : 0;

  const viewModes: ReadonlyArray<{
    readonly mode: MarkdownEditorViewMode;
    readonly label: string;
    readonly icon: typeof Pencil;
  }> = [
    { mode: "edit", label: gt`Edit`, icon: Pencil },
    { mode: "split", label: gt`Split`, icon: Columns2 },
    { mode: "preview", label: gt`Preview`, icon: Eye },
  ];

  return (
    <div
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-col bg-background text-foreground",
        className,
      )}
      data-markdown-notes-editor=""
    >
      {/* Draggable Note Tabs Strip */}
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border/70 bg-muted/25 px-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToHorizontalAxis]}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={notes.map((note) => note.id)}
              strategy={horizontalListSortingStrategy}
            >
              {notes.map((note, index) => (
                <SortableNoteTab
                  key={note.id}
                  note={note}
                  isActive={note.id === activeNote?.id}
                  canClose={notes.length > 1}
                  hasOtherNotes={notes.length > 1}
                  hasNotesToRight={index < notes.length - 1}
                  onSelect={() => selectNote(note.id)}
                  onClose={() => closeNote(note.id)}
                  onCloseOthers={() => closeOtherNotes(note.id)}
                  onCloseToRight={() => closeNotesToRight(note.id)}
                  onDuplicate={() => {
                    duplicateNote(note.id);
                  }}
                  onRename={(title) => updateNote(note.id, { title })}
                  onEditSavePath={() => openPathEditorForNote(note)}
                  onSaveToDisk={() => void saveNoteToDisk(note)}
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
                  className="size-6 shrink-0"
                  aria-label={gt`New Markdown note`}
                  onClick={() => createNote()}
                />
              }
            >
              <Plus className="size-3.5" />
            </TooltipTrigger>
            <TooltipPopup side="bottom" sideOffset={4}>
              {gt`New Markdown note`}
            </TooltipPopup>
          </Tooltip>
        </div>
      </div>

      {/* Inline Save Path Editor Bar */}
      {activeNote && editingPathNoteId === activeNote.id ? (
        <div className="flex shrink-0 items-center gap-1.5 border-b border-border/60 bg-muted/20 px-2.5 py-1.5">
          <FolderOpen className="size-3.5 shrink-0 text-muted-foreground" />
          <Input
            size="sm"
            value={draftPath}
            onChange={(event) => setDraftPath(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                const trimmed = draftPath.trim();
                updateNote(activeNote.id, { savePath: trimmed || null });
                setEditingPathNoteId(null);
              } else if (event.key === "Escape") {
                setEditingPathNoteId(null);
              }
            }}
            placeholder={cwd || gt`Enter folder path...`}
            aria-label={gt`Note save directory`}
            className="min-w-0 flex-1"
          />
          {isElectron ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void pickSaveFolderForNote(activeNote)}
            >
              <T>Browse</T>
            </Button>
          ) : null}
          <Button
            type="button"
            variant="default"
            size="xs"
            onClick={() => {
              const trimmed = draftPath.trim();
              updateNote(activeNote.id, { savePath: trimmed || null });
              setEditingPathNoteId(null);
            }}
          >
            <T>Apply</T>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setEditingPathNoteId(null)}
          >
            <T>Cancel</T>
          </Button>
        </div>
      ) : null}

      {/* Formatting Toolbar & View Mode Switcher */}
      {activeNote ? (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-border/60 bg-background px-2 py-1">
          <div className="flex items-center gap-0.5">
            <ToolbarIconButton
              label={gt`Heading`}
              onClick={() => applyLinePrefix("## ")}
              icon={<Heading2 className="size-3.5" />}
            />
            <ToolbarIconButton
              label={gt`Bold`}
              onClick={() => applyWrap("**", "**", "bold")}
              icon={<Bold className="size-3.5" />}
            />
            <ToolbarIconButton
              label={gt`Italic`}
              onClick={() => applyWrap("*", "*", "italic")}
              icon={<Italic className="size-3.5" />}
            />
            <ToolbarIconButton
              label={gt`Inline code`}
              onClick={() => applyWrap("`", "`", "code")}
              icon={<Code className="size-3.5" />}
            />
            <ToolbarIconButton
              label={gt`Code block`}
              onClick={() => applyWrap("\n```\n", "\n```\n", "code")}
              icon={<FileCode2 className="size-3.5" />}
            />
            <div className="mx-1 h-4 w-px bg-border/70" />
            <ToolbarIconButton
              label={gt`Bullet list`}
              onClick={() => applyLinePrefix("- ")}
              icon={<List className="size-3.5" />}
            />
            <ToolbarIconButton
              label={gt`Task list`}
              onClick={() => applyLinePrefix("- [ ] ")}
              icon={<ListTodo className="size-3.5" />}
            />
            <ToolbarIconButton
              label={gt`Quote`}
              onClick={() => applyLinePrefix("> ")}
              icon={<Quote className="size-3.5" />}
            />
            <ToolbarIconButton
              label={gt`Link`}
              onClick={() => applyWrap("[", "](https://)", "link")}
              icon={<Link2 className="size-3.5" />}
            />
          </div>

          <div className="flex items-center gap-1">
            <div className="inline-flex items-center rounded-md border border-border/70 bg-muted/30 p-0.5">
              {viewModes.map(({ mode, label, icon: Icon }) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    "inline-flex h-5.5 items-center gap-1 rounded px-1.5 text-2xs transition-colors",
                    viewMode === mode
                      ? "bg-background font-medium text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="mx-0.5 h-4 w-px bg-border/70" />

            <ToolbarIconButton
              label={copied ? gt`Copied` : gt`Copy Markdown`}
              onClick={handleCopyMarkdown}
              icon={
                copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />
              }
            />
            <ToolbarIconButton
              label={gt`Import .md file`}
              onClick={() => fileInputRef.current?.click()}
              icon={<Upload className="size-3.5" />}
            />
            <ToolbarIconButton
              label={gt`Export .md file`}
              onClick={handleExportMarkdown}
              icon={<Download className="size-3.5" />}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept=".md,.markdown,.txt,text/markdown,text/plain"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>
        </div>
      ) : null}

      {/* Editor / Split / Preview Body */}
      {activeNote ? (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {viewMode !== "preview" ? (
            <div
              className={cn(
                "flex min-h-0 min-w-0 flex-1 flex-col",
                viewMode === "split" && "border-r border-border/70",
              )}
            >
              <textarea
                ref={textareaRef}
                value={activeNote.content}
                onChange={(event) => updateNote(activeNote.id, { content: event.target.value })}
                onKeyDown={handleEditorKeyDown}
                placeholder={gt`Write Markdown here...`}
                aria-label={gt`Markdown editor`}
                spellCheck={false}
                className="min-h-0 flex-1 resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/55"
              />
            </div>
          ) : null}

          {viewMode !== "edit" ? (
            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4">
              {activeNote.content.trim().length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  <T>Nothing to preview yet.</T>
                </p>
              ) : (
                <ChatMarkdown
                  text={activeNote.content}
                  cwd={cwd}
                  onTaskListChange={handleTaskListToggle}
                />
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Status Footer */}
      {activeNote ? (
        <div className="flex h-6 shrink-0 items-center justify-between gap-2 border-t border-border/60 bg-muted/20 px-3 text-2xs text-muted-foreground tabular-nums">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              className="inline-flex min-w-0 items-center gap-1 truncate hover:text-foreground"
              onClick={() => openPathEditorForNote(activeNote)}
            >
              <FolderOpen className="size-3 shrink-0 opacity-75" />
              <span className="truncate">
                {activeNote.savePath
                  ? `${activeNote.savePath}/${sanitizeNoteFileName(activeNote.title)}`
                  : gt`Set save path...`}
              </span>
            </button>
            {activeNote.savePath ? (
              <button
                type="button"
                disabled={saving}
                className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-foreground hover:bg-accent disabled:opacity-50"
                onClick={() => void saveNoteToDisk(activeNote)}
              >
                <Save className="size-3" />
                <span>{saving ? gt`Saving...` : gt`Save`}</span>
              </button>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span>
              {wordCount} {wordCount === 1 ? gt`word` : gt`words`}
            </span>
            <span>
              {lineCount} {lineCount === 1 ? gt`line` : gt`lines`}
            </span>
            <span>{activeNote.content.length} chars</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ToolbarIconButton({
  label,
  icon,
  onClick,
}: {
  readonly label: string;
  readonly icon: React.ReactNode;
  readonly onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost-muted"
            size="icon-xs"
            className="size-6"
            aria-label={label}
            onClick={onClick}
          />
        }
      >
        {icon}
      </TooltipTrigger>
      <TooltipPopup side="bottom" sideOffset={4}>
        {label}
      </TooltipPopup>
    </Tooltip>
  );
}

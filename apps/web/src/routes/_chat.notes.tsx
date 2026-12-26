import { createFileRoute } from "@tanstack/react-router";
import { useAtomValue } from "@effect/atom-react";
import { MarkdownNotesEditor } from "../components/markdown-notes/MarkdownNotesEditor";
import { SidebarInset } from "../components/ui/sidebar";
import { primaryServerConfigAtom } from "../state/server";

function NotesRouteView() {
  const serverConfig = useAtomValue(primaryServerConfigAtom);
  return (
    <SidebarInset className="flex h-dvh min-h-0 flex-1 flex-col overflow-hidden">
      <MarkdownNotesEditor cwd={serverConfig?.cwd} />
    </SidebarInset>
  );
}

export const Route = createFileRoute("/_chat/notes")({
  component: NotesRouteView,
});

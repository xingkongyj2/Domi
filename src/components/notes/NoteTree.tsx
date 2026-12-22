import { useEffect, useMemo, useState } from "react";
import { t } from "@/lib/i18n";
import type { NoteFolderPath, NoteListing } from "../../../shared/notes";
import { NoteList } from "./NoteList";
import { notesApi } from "./notes-api";
import type { useNotes } from "./use-notes";

const ROOT: NoteFolderPath = [];

type TreeProps = {
  notes: ReturnType<typeof useNotes>;
  disabled: boolean;
  onOpen: (path: NoteFolderPath) => void;
};

export function NoteTree({ notes, disabled, onOpen, parent = ROOT, name }: TreeProps & {
  parent?: NoteFolderPath;
  name?: string;
}) {
  const path = useMemo(() => name === undefined ? ROOT : [...parent, name], [parent, name]);
  const { folder, listing, listStatus, listRequest, selection, select, actions } = notes;
  const ancestor = path.every((part, index) => folder[index] === part);
  const current = ancestor && folder.length === path.length;
  const child = ancestor ? folder[path.length] : undefined;
  const [snapshot, setSnapshot] = useState<NoteListing>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [folded, setFolded] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (child === undefined) return;
    setFolded((previous) => {
      if (!previous.has(child)) return previous;
      const next = new Set(previous);
      next.delete(child);
      return next;
    });
  }, [child, folder, selection?.id]);

  const activeListing = current && listStatus === "ready" ? listing : undefined;
  useEffect(() => {
    setFailed(false);
    if (current) {
      if (activeListing) setSnapshot(activeListing);
      return;
    }
    const request = new AbortController();
    void notesApi.list(path, request.signal).then((result) => {
      if (!request.signal.aborted) setSnapshot(result);
    }, () => {
      if (!request.signal.aborted) setFailed(true);
    });
    return () => request.abort();
  }, [path, current, activeListing, listRequest, attempt]);

  const items = activeListing ?? snapshot;
  if (failed) return <button type="button" className="notes-list-row text-ink-secondary"
    onClick={() => setAttempt((count) => count + 1)}>{t("notes.retry")}</button>;
  if (!items) return null;
  return <NoteList listing={items} folder={path} selectedId={current ? selection?.id : undefined}
    actions={actions} disabled={disabled} onSelect={(id) => select(id, path)}
    onOpen={(next) => {
      setFolded((previous) => {
        const open = new Set(previous);
        open.delete(next[path.length]);
        return open;
      });
      onOpen(next);
    }}
    branch={{
      selected: !selection && folder.length === path.length + 1 ? child : undefined,
      expanded: (key) => !folded.has(key),
      toggle: (key) => setFolded((previous) => {
        const next = new Set(previous);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
      children: (key) => <NoteTree notes={notes} disabled={disabled} onOpen={onOpen} parent={path} name={key} />,
    }} />;
}

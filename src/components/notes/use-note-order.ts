import { useMemo, useState, type DragEvent } from "react";
import { moveFolder, placeFolder } from "@/lib/folder-order";
import { t } from "@/lib/i18n";
import { noteFolderKey, type NoteFolderPath, type NoteListing } from "../../../shared/notes";
import type { NoteEntry } from "./notes-api";

const DRAG_TYPE = "application/x-domi-note-entry";
type Drop = { key: string; place: "before" | "after" };
type Drag = { key: string; folder: NoteFolderPath; keys: string[]; drop?: Drop };

export function itemKey(entry: NoteEntry) {
  return entry.kind === "note" ? entry.id : noteFolderKey(entry.name);
}

function entryMap(listing: NoteListing) {
  const entries = new Map<string, NoteEntry>();
  for (const name of listing.folders) entries.set(noteFolderKey(name), { kind: "folder", name });
  for (const { id, title } of listing.notes) entries.set(id, { kind: "note", id, name: title });
  return entries;
}

function dropPlace(event: DragEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  return event.clientY < rect.top + rect.height / 2 ? "before" : "after";
}

export function useNoteOrder(listing: NoteListing, folder: NoteFolderPath, disabled: boolean, save: (order: string[]) => Promise<boolean>) {
  const entries = useMemo(() => entryMap(listing), [listing]);
  const [drag, setDrag] = useState<Drag>();
  const [status, setStatus] = useState("");
  const active = drag?.folder === folder ? drag : undefined;
  const keys = active?.keys ?? listing.order ?? [...entries.keys()];
  const enabled = !disabled && keys.length > 1;

  async function reorder(key: string, next: string[]) {
    if (!enabled || keys.every((item, index) => item === next[index])) return;
    setStatus("");
    if (!await save(next)) return;
    setStatus(t("notes.position", { position: next.indexOf(key) + 1, count: next.length }));
  }

  function step(key: string, direction: -1 | 1, trigger: HTMLButtonElement) {
    void reorder(key, moveFolder(keys, key, direction));
    requestAnimationFrame(() => {
      if (!trigger.isConnected) return;
      if (document.activeElement === document.body) trigger.focus({ preventScroll: true });
      trigger.scrollIntoView({ block: "nearest" });
    });
  }

  function rowDrag(key: string) {
    return {
      "data-drop": active?.drop?.key === key ? active.drop.place : undefined,
      "data-dragging": active?.key === key ? "" : undefined,
      onDragStart(event: DragEvent<HTMLLIElement>) {
        if (!enabled) return;
        event.stopPropagation();
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData(DRAG_TYPE, key);
        setDrag({ key, folder, keys });
      },
      onDragEnd() { setDrag(undefined); },
      onDragOver(event: DragEvent<HTMLLIElement>) {
        if (!enabled || !active || !event.dataTransfer.types.includes(DRAG_TYPE)) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "move";
        const place = dropPlace(event);
        if (active.drop?.key === key && active.drop.place === place) return;
        setDrag({ ...active, drop: active.key === key ? undefined : { key, place } });
      },
      onDragLeave(event: DragEvent<HTMLLIElement>) {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
        setDrag((current) => current?.drop?.key === key ? { ...current, drop: undefined } : current);
      },
      onDrop(event: DragEvent<HTMLLIElement>) {
        if (!enabled || !active || event.dataTransfer.getData(DRAG_TYPE) !== active.key) return;
        event.preventDefault();
        event.stopPropagation();
        setDrag(undefined);
        void reorder(active.key, placeFolder(keys, active.key, key, dropPlace(event)));
      },
    };
  }

  return { entries, keys, enabled, step, rowDrag, status };
}

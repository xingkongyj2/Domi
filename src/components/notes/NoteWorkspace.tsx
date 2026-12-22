import { Copy, Download, Ellipsis, Files, FolderInput, Upload } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { copyText } from "@/lib/copy-text";
import { downloadMarkdownTranscript } from "@/lib/export-transcript";
import { t } from "@/lib/i18n";
import { noteForExport } from "../../../shared/notes";
import { SidebarPopoverMenu, type SidebarMenuItem } from "../SidebarPopoverMenu";
import { NoteEditor } from "./NoteEditor";
import { NoteOutline } from "./NoteOutline";
import type { NoteDraft } from "./note-draft";
import { portableMarkdown } from "./note-media";

export function NoteWorkspace({ draft, title, header, feedback, scrollPositions, duplicate, move, importFile }: {
  draft: NoteDraft;
  title: string;
  header: (tools: ReactNode) => ReactNode;
  feedback: ReactNode;
  scrollPositions: Map<string, number>;
  duplicate: () => void;
  move: () => void;
  importFile: () => void;
}) {
  const [notice, setNotice] = useState("");
  const [stats, setStats] = useState("");
  const scroller = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const pane = scroller.current;
    const saved = scrollPositions.get(draft.id);
    if (!pane || !saved) return;
    const content = pane.querySelector(".notes-editor-width");
    if (!content) return;
    const restore = new ResizeObserver(() => {
      pane.scrollTop = saved;
      if (pane.scrollTop >= saved - 1) stopRestoring();
    });
    const stopRestoring = () => {
      restore.disconnect();
      for (const event of ["wheel", "pointerdown", "keydown"]) pane.removeEventListener(event, stopRestoring);
    };
    restore.observe(content);
    for (const event of ["wheel", "pointerdown", "keydown"]) pane.addEventListener(event, stopRestoring);
    return stopRestoring;
  }, [draft.id, scrollPositions]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2400);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey ||
        !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "s" ||
        document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      draft.flush();
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [draft]);

  async function download() {
    try {
      const content = await portableMarkdown(noteForExport(draft.text));
      downloadMarkdownTranscript(title.replace(/[\\/:*?"<>|]/g, "_").slice(0, 80) + ".md", content);
    } catch { setNotice(t("notes.exportError")); }
  }

  const items: SidebarMenuItem[] = [
    { key: "move", label: t("notes.move"), icon: <FolderInput size={16} aria-hidden="true" />, onSelect: move },
    { key: "duplicate", label: t("notes.duplicate"), icon: <Files size={16} aria-hidden="true" />, onSelect: duplicate },
    { key: "copy", label: t("notes.copyMarkdown"), icon: <Copy size={16} aria-hidden="true" />, separatorBefore: true,
      onSelect: () => void copyText(noteForExport(draft.text)).then((result) => setNotice(t(result === "copied" ? "notes.copied" : "notes.copyFailed"))) },
    { key: "download", label: t("notes.export"), icon: <Download size={16} aria-hidden="true" />, onSelect: () => void download() },
    { key: "import", label: t("notes.import"), icon: <Upload size={16} aria-hidden="true" />, onSelect: importFile },
    { key: "info", label: stats || t("notes.info"), disabled: true, separatorBefore: true, onSelect: () => {} },
  ];

  return <>
    {header(<>
      <NoteOutline container={scroller} />
      <SidebarPopoverMenu ariaLabel={t("notes.options")} triggerTitle={t("notes.options")} placement="below" align="end"
        triggerClassName="ui-icon-button" renderTrigger={() => <Ellipsis size={16} aria-hidden="true" />} items={items}
        onOpenChange={(open) => {
          if (!open) return;
          const text = noteForExport(draft.text);
          setStats(t("notes.statistics", { characters: [...text.replace(/\s/g, "")].length, lines: text.split("\n").length }));
        }} />
    </>)}
    <div className="notes-document-feedback">{feedback}
      {notice && <p role="status">{notice}</p>}
    </div>
    <div className="notes-workspace">
      <div className="notes-document-scroll" ref={scroller}
        onScroll={(event) => scrollPositions.set(draft.id, event.currentTarget.scrollTop)}>
        <NoteEditor draft={draft} />
      </div>
    </div>
  </>;
}

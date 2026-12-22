import type { EditorView } from "@codemirror/view";
import { Focus, Link2, BookOpen, Check, Columns2, Copy, Download, Ellipsis, FileCode2, Files, FolderInput, PenLine, Replace, StretchHorizontal, TextCursorInput, Upload, X } from "lucide-react";
import { useDeferredValue, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { copyText } from "@/lib/copy-text";
import { downloadMarkdownTranscript } from "@/lib/export-transcript";
import { t } from "@/lib/i18n";
import { noteFrontmatter } from "../../../shared/notes";
import { SidebarPopoverMenu, type SidebarMenuItem } from "../SidebarPopoverMenu";
import { NoteEditor } from "./NoteEditor";
import { NoteOutline } from "./NoteOutline";
import { NotePreview } from "./NotePreview";
import { findInSource, NoteSource } from "./NoteSource";
import type { NoteDraft } from "./note-draft";
import { portableMarkdown } from "./note-media";

const modes = [
  ["rich", "notes.rich", PenLine], ["source", "notes.source", FileCode2],
  ["split", "notes.split", Columns2], ["preview", "notes.preview", BookOpen],
] as const;
type Mode = typeof modes[number][0];

function sourceOnly(text: string) {
  return !!noteFrontmatter(text) || /^ {0,3}\[[^\]]+\]:\s*/m.test(text);
}

export function NoteWorkspace({ draft, title, header, feedback, scrollPositions, backlinks, duplicate, move, rename, importFile }: {
  draft: NoteDraft;
  title: string;
  header: (tools: ReactNode) => ReactNode;
  feedback: ReactNode;
  scrollPositions: RefObject<Map<string, number>>;
  backlinks: () => void;
  duplicate: () => void;
  move: () => void;
  rename: () => void;
  importFile: () => void;
}) {
  const [fallback, setFallback] = useState(() => sourceOnly(draft.text));
  const [mode, setMode] = useState<Mode>(fallback ? "split" : "rich");
  const [focus, setFocus] = useState(false);
  const [wide, setWide] = useState(false);
  const [text, setText] = useState(draft.text);
  const preview = useDeferredValue(text);
  const [notice, setNotice] = useState("");
  const [stats, setStats] = useState("");
  const editor = useRef<EditorView | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const withSource = mode === "source" || mode === "split";

  useLayoutEffect(() => {
    const pane = frame.current?.querySelector<HTMLElement>(".notes-document-scroll");
    if (!pane || mode !== "rich") return;
    const positions = scrollPositions.current;
    const restore = requestAnimationFrame(() => { pane.scrollTop = positions.get(draft.id) ?? 0; });
    const remember = () => positions.set(draft.id, pane.scrollTop);
    pane.addEventListener("scroll", remember);
    return () => {
      cancelAnimationFrame(restore);
      pane.removeEventListener("scroll", remember);
    };
  }, [draft.id, mode, scrollPositions]);

  function switchMode(next: Mode) {
    draft.flush();
    setText(draft.text);
    const unsupported = next === "rich" && sourceOnly(draft.text);
    setFallback(unsupported);
    setMode(unsupported ? "split" : next);
  }

  function find() {
    if (!editor.current) switchMode("split");
    requestAnimationFrame(() => { if (editor.current) findInSource(editor.current); });
  }

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2400);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const source = editor.current?.scrollDOM;
    const reading = frame.current?.querySelector<HTMLElement>(".notes-document-scroll");
    if (mode !== "split" || !source || !reading) return;
    const follow = () => {
      const progress = source.scrollTop / Math.max(1, source.scrollHeight - source.clientHeight);
      reading.scrollTop = progress * (reading.scrollHeight - reading.clientHeight);
    };
    follow();
    source.addEventListener("scroll", follow);
    return () => source.removeEventListener("scroll", follow);
  }, [mode]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.altKey || !(event.metaKey || event.ctrlKey) ||
        document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const letter = event.key.toLowerCase();
      if (letter === "f" && event.shiftKey) setFocus((enabled) => !enabled);
      else if (letter === "f") find();
      else if (letter === "s" && !event.shiftKey) draft.flush();
      else if (letter === "e" && !event.shiftKey) switchMode(mode === "rich" ? "source" : "rich");
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });

  async function download() {
    try {
      const content = await portableMarkdown(draft.text);
      downloadMarkdownTranscript(title.replace(/[\\/:*?"<>|]/g, "_").slice(0, 80) + ".md", content);
    } catch { setNotice(t("notes.exportError")); }
  }

  useEffect(() => {
    if (!focus || mode !== "rich") return;
    let previous: Element | null = null;
    const changed = () => {
      const anchor = document.getSelection()?.anchorNode;
      const parent = anchor instanceof Element ? anchor : anchor?.parentElement;
      const current = parent?.closest(".notes-prose > *") ?? null;
      if (current === previous) return;
      previous?.removeAttribute("data-writing");
      if (current && frame.current?.contains(current)) current.setAttribute("data-writing", "");
      previous = current;
    };
    changed();
    document.addEventListener("selectionchange", changed);
    return () => { document.removeEventListener("selectionchange", changed); previous?.removeAttribute("data-writing"); };
  }, [focus, mode]);

  const items: SidebarMenuItem[] = [
    ...modes.map(([value, key, Icon]) => ({
      key: value, label: t(key), checked: mode === value, trailing: mode === value && <Check size={16} aria-hidden="true" />, icon: <Icon size={16} aria-hidden="true" />, onSelect: () => switchMode(value),
    })),
    { key: "focus", label: t(focus ? "notes.endFocus" : "notes.focus"), active: focus,
      icon: <Focus size={16} aria-hidden="true" />, onSelect: () => setFocus(!focus) },
    { key: "width", label: t("notes.wide"), active: wide, icon: <StretchHorizontal size={16} aria-hidden="true" />, onSelect: () => setWide(!wide) },
    { key: "find", label: t("notes.findReplace"), icon: <Replace size={16} aria-hidden="true" />, onSelect: find, separatorBefore: true },
    { key: "backlinks", label: t("notes.backlinks"), icon: <Link2 size={16} aria-hidden="true" />, onSelect: backlinks },
    { key: "rename", label: t("notes.renameNote"), icon: <TextCursorInput size={16} aria-hidden="true" />, onSelect: rename },
    { key: "move", label: t("notes.move"), icon: <FolderInput size={16} aria-hidden="true" />, onSelect: move },
    { key: "duplicate", label: t("notes.duplicate"), icon: <Files size={16} aria-hidden="true" />, onSelect: duplicate },
    { key: "copy", label: t("notes.copyMarkdown"), icon: <Copy size={16} aria-hidden="true" />, separatorBefore: true,
      onSelect: () => void copyText(draft.text).then((result) => setNotice(t(result === "copied" ? "notes.copied" : "notes.copyFailed"))) },
    { key: "download", label: t("notes.export"), icon: <Download size={16} aria-hidden="true" />, onSelect: () => void download() },
    { key: "import", label: t("notes.import"), icon: <Upload size={16} aria-hidden="true" />, onSelect: importFile },
    { key: "info", label: stats || t("notes.info"), disabled: true, separatorBefore: true, onSelect: () => {} },
  ];

  return <>
    {header(<>
      {focus && <button type="button" className="ui-icon-button" title={t("notes.endFocus")} aria-label={t("notes.endFocus")}
        onClick={() => setFocus(false)}><Focus size={16} aria-hidden="true" /></button>}
      {mode !== "rich" && <button type="button" className="ui-button notes-return" title={t("notes.rich")}
        onClick={() => switchMode("rich")}><PenLine size={16} aria-hidden="true" /><span>{t("notes.rich")}</span></button>}
      <SidebarPopoverMenu ariaLabel={t("notes.options")} triggerTitle={t("notes.options")} placement="below" align="end"
        triggerClassName="ui-icon-button" renderTrigger={() => <Ellipsis size={16} aria-hidden="true" />} items={items}
        onOpenChange={(open) => {
          if (open) setStats(t("notes.statistics", { characters: [...draft.text.replace(/\s/g, "")].length, lines: draft.text.split("\n").length }));
        }} />
    </>)}
    <div className="notes-document-feedback">{feedback}
      {notice && <p role="status">{notice}</p>}
      {fallback && <div className="flex items-center gap-2 text-ink-secondary">{t("notes.sourceFallback")}
        <button type="button" className="ui-icon-button" aria-label={t("common.close")} onClick={() => setFallback(false)}><X size={14} aria-hidden="true" /></button>
      </div>}
    </div>
    <div className="notes-workspace" ref={frame} data-mode={mode} data-focus={focus || undefined} data-wide={wide || undefined}>
      {withSource && <NoteSource draft={draft} editor={editor} onEdit={setText} />}
      {mode !== "source" && <div className="notes-reading-pane">
        <NoteOutline container={frame} key={mode} />
        <div className="notes-document-scroll" key={mode}>
          {mode === "rich" ? <NoteEditor draft={draft} fallback={() => { setText(draft.text); setMode("split"); setFallback(true); }} />
            : <NotePreview text={preview} />}
        </div>
      </div>}
    </div>
  </>;
}

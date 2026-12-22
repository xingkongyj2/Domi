import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { markdown } from "@codemirror/lang-markdown";
import { tags } from "@lezer/highlight";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { openSearchPanel, search, searchKeymap } from "@codemirror/search";
import { EditorState, Prec } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { useLayoutEffect, useRef, type RefObject } from "react";
import { t } from "@/lib/i18n";
import type { NoteDraft } from "./note-draft";

export const noteHighlight = Prec.highest(syntaxHighlighting(HighlightStyle.define([
  { tag: tags.heading, fontWeight: "600", color: "var(--color-ink)" },
  { tag: tags.strong, fontWeight: "600" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: [tags.comment, tags.quote, tags.processingInstruction, tags.meta, tags.punctuation], color: "var(--color-ink-secondary)" },
  { tag: [tags.url, tags.link, tags.keyword, tags.tagName, tags.number, tags.bool], color: "var(--color-accent-text)" },
  { tag: [tags.string, tags.monospace, tags.attributeName], color: "var(--color-ink-secondary)" },
])));

export const notePhrases = EditorState.phrases.of({
  Find: t("notes.find"), Replace: t("notes.replace"), next: t("notes.next"), previous: t("notes.previous"),
  all: t("notes.all"), "match case": t("notes.case"), regexp: t("notes.regex"), "by word": t("notes.word"),
  replace: t("notes.replace"), "replace all": t("notes.replaceAll"), close: t("common.close"),
});

export function NoteSource({ draft, editor, onEdit }: {
  draft: NoteDraft;
  editor: RefObject<EditorView | null>;
  onEdit: (text: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      doc: draft.text,
      extensions: [
        history(), markdown(), lineNumbers(), EditorView.lineWrapping, noteHighlight,
        search({ top: true }), notePhrases,
        EditorView.contentAttributes.of({ "aria-label": t("notes.source"), "aria-multiline": "true", role: "textbox", spellcheck: "false" }),
        keymap.of([...searchKeymap, ...historyKeymap, ...defaultKeymap, indentWithTab]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            const text = update.state.doc.toString();
            draft.edit(text);
            onEdit(text);
          }
          if (update.focusChanged && !update.view.hasFocus) draft.flush();
        }),
      ],
    });
    editor.current = view;
    view.focus();
    return () => { editor.current = null; view.destroy(); draft.flush(); };
  }, [draft, editor, onEdit]);
  return <div ref={host} className="notes-source" dir="ltr" />;
}

export function findInSource(view: EditorView) {
  openSearchPanel(view);
}

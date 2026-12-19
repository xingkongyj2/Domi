import {
  AdmonitionDirectiveDescriptor, MDXEditor, addComposerChild$, codeBlockPlugin, codeMirrorPlugin, directivesPlugin,
  headingsPlugin, lexical, lexicalTheme, linkDialogPlugin, linkPlugin, listsPlugin, markdownShortcutPlugin, quotePlugin,
  realmPlugin, rootEditor$, tablePlugin, thematicBreakPlugin, useCellValue,
} from "@mdxeditor/editor";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { t } from "@/lib/i18n";
import type { LocaleKey } from "@/locales";
import type { NoteDraft } from "./note-draft";
import { noteSlashMenuPlugin } from "./NoteSlashMenu";
import { noteSelectionToolbarPlugin } from "./NoteSelectionToolbar";
import "@mdxeditor/editor/style.css";

function FocusNoteOnOpen() {
  const editor = useCellValue(rootEditor$);
  useLayoutEffect(() => editor?.registerRootListener((element) => {
    if (!element) return;
    queueMicrotask(() => {
      if (!element.isConnected || editor.getRootElement() !== element) return;
      element.focus({ preventScroll: true });
      editor.update(() => { lexical.$getRoot().selectStart(); }, { discrete: true, tag: lexical.SKIP_SCROLL_INTO_VIEW_TAG });
    });
  }), [editor]);
  return null;
}

const focusNoteOnOpen = realmPlugin({ init: (realm) => realm.pub(addComposerChild$, FocusNoteOnOpen) });
const PLUGINS = [
  headingsPlugin(), listsPlugin(), quotePlugin(), linkPlugin(), linkDialogPlugin({ showLinkTitleField: false }), tablePlugin(), thematicBreakPlugin(),
  directivesPlugin({ directiveDescriptors: [AdmonitionDirectiveDescriptor] }),
  codeBlockPlugin({ defaultCodeBlockLanguage: "text" }),
  codeMirrorPlugin({ codeBlockLanguages: { text: "Text", ts: "TypeScript", js: "JavaScript", json: "JSON", python: "Python", bash: "Shell" } }),
  markdownShortcutPlugin(), noteSlashMenuPlugin(), noteSelectionToolbarPlugin(), focusNoteOnOpen(),
];
const MARKDOWN_OPTIONS = { bullet: "-", listItemIndent: "one" } as const;
const NOTE_THEME = { ...lexicalTheme, admonition: { ...lexicalTheme.admonition, note: "notes-callout" } };

const EDITOR_LABELS: Readonly<Partial<Record<string, LocaleKey>>> = {
  "contentArea.editableMarkdown": "notes.editor",
  "createLink.url": "notes.link.url",
  "createLink.urlPlaceholder": "notes.link.placeholder",
  "createLink.text": "notes.link.text",
  "createLink.textTooltip": "notes.link.text",
  "createLink.saveTooltip": "notes.link.save",
  "createLink.cancelTooltip": "notes.link.cancel",
  "dialogControls.save": "notes.link.save",
  "dialogControls.cancel": "notes.link.cancel",
};

export function NoteEditor({ draft }: { draft: NoteDraft }) {
  const [source, setSource] = useState<string | null>(null);
  const blankAtOpen = useRef(!draft.text.trim());
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  if (source !== null) return (
    <div className="notes-editor-width flex min-h-full flex-col">
      <p className="mb-4 text-sm text-ink-secondary">{t("notes.sourceFallback")}</p>
      <textarea autoFocus className="notes-source flex-1" dir="auto" aria-label={t("notes.editor")} value={source}
        onChange={(event) => { setSource(event.target.value); draft.edit(event.target.value); }} onBlur={draft.flush} />
    </div>
  );
  return (
    <div className="notes-editor-width" dir="auto" style={{
      "--notes-title-placeholder": JSON.stringify(t("notes.titlePlaceholder")),
      "--notes-body-placeholder": JSON.stringify(t("notes.placeholder")),
    } as CSSProperties}>
      <MDXEditor markdown={draft.text.trim() ? draft.text : "#"} plugins={PLUGINS} className="notes-editor" contentEditableClassName="notes-prose"
        placeholder={t("notes.placeholder")} suppressHtmlProcessing
        toMarkdownOptions={MARKDOWN_OPTIONS} lexicalTheme={NOTE_THEME}
        translation={(key, fallback, params) => {
          const label = EDITOR_LABELS[key];
          return label ? t(label) : fallback.replace(/{{(\w+)}}/g, (token, name: string) => String(params?.[name] ?? token));
        }}
        onChange={(markdown, initial) => {
          if (initial && !mounted.current) return;
          draft.edit(blankAtOpen.current ? markdown.replace(/^#(?:\n{2,}|$)/, "") : markdown);
        }}
        onError={() => setSource(draft.text)} onBlur={draft.flush} />
    </div>
  );
}

import {
  AdmonitionDirectiveDescriptor, MDXEditor, codeBlockPlugin, codeMirrorPlugin, directivesPlugin, headingsPlugin,
  lexicalTheme, linkDialogPlugin, linkPlugin, listsPlugin, markdownShortcutPlugin, quotePlugin, tablePlugin, thematicBreakPlugin,
} from "@mdxeditor/editor";
import { useLayoutEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import type { LocaleKey } from "@/locales";
import type { NoteDraft } from "./note-draft";
import { noteSlashMenuPlugin } from "./NoteSlashMenu";
import { noteSelectionToolbarPlugin } from "./NoteSelectionToolbar";
import "@mdxeditor/editor/style.css";

const PLUGINS = [
  headingsPlugin(), listsPlugin(), quotePlugin(), linkPlugin(), linkDialogPlugin({ showLinkTitleField: false }), tablePlugin(), thematicBreakPlugin(),
  directivesPlugin({ directiveDescriptors: [AdmonitionDirectiveDescriptor] }),
  codeBlockPlugin({ defaultCodeBlockLanguage: "text" }),
  codeMirrorPlugin({ codeBlockLanguages: { text: "Text", ts: "TypeScript", js: "JavaScript", json: "JSON", python: "Python", bash: "Shell" } }),
  markdownShortcutPlugin(), noteSlashMenuPlugin(), noteSelectionToolbarPlugin(),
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
  const container = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    const frame = requestAnimationFrame(() => {
      container.current?.querySelector<HTMLElement>('.notes-prose[contenteditable="true"], textarea')?.focus({ preventScroll: true });
    });
    return () => {
      mounted.current = false;
      cancelAnimationFrame(frame);
    };
  }, []);
  if (source !== null) return (
    <div ref={container} className="notes-editor-width flex min-h-full flex-col">
      <p className="mb-4 text-sm text-ink-secondary">{t("notes.sourceFallback")}</p>
      <textarea className="notes-source flex-1" dir="auto" aria-label={t("notes.editor")} value={source}
        onChange={(event) => { setSource(event.target.value); draft.edit(event.target.value); }} onBlur={draft.flush} />
    </div>
  );
  return (
    <div ref={container} className="notes-editor-width" dir="auto">
      <MDXEditor markdown={draft.text} plugins={PLUGINS} className="notes-editor" contentEditableClassName="notes-prose"
        placeholder={t("notes.placeholder")} suppressHtmlProcessing
        toMarkdownOptions={MARKDOWN_OPTIONS} lexicalTheme={NOTE_THEME}
        translation={(key, fallback, params) => {
          const label = EDITOR_LABELS[key];
          return label ? t(label) : fallback.replace(/{{(\w+)}}/g, (token, name: string) => String(params?.[name] ?? token));
        }}
        onChange={(markdown, initial) => { if (!initial || mounted.current) draft.edit(markdown); }}
        onError={() => setSource(draft.text)} onBlur={draft.flush} />
    </div>
  );
}

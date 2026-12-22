import {
  AdmonitionDirectiveDescriptor, MDXEditor, addComposerChild$, codeBlockPlugin, codeMirrorPlugin, directivesPlugin,
  createRootEditorSubscription$, type EditorSubscription,
  headingsPlugin, imagePlugin, insertMarkdown$, lexical, lexicalTheme, linkDialogPlugin, linkPlugin, listsPlugin,
  markdownShortcutPlugin, quotePlugin, realmPlugin, rootEditor$, tablePlugin, thematicBreakPlugin, useCellValue, useRealm,
} from "@mdxeditor/editor";
import { HIGHLIGHT, STRIKETHROUGH, registerMarkdownShortcuts } from "@lexical/markdown";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import type { LocaleKey } from "@/locales";
import { MAX_NOTE_TITLE_LENGTH, noteMarkdown, splitNote } from "../../../shared/notes";
import type { NoteDraft } from "./note-draft";
import { previewImage, uploadNoteImage } from "./note-media";
import { NoteSearch } from "./NoteSearch";
import { chooseNoteLink, noteLinksPlugin, ReferenceNode, referenceShortcut } from "./NoteLinks";
import { noteAlignmentPlugin } from "./NoteAlignment";
import { NoteBlockTools } from "./NoteBlockTools";
import { EquationNode, noteMathPlugin } from "./NoteMath";
import { NoteImageDialog } from "./NoteImageDialog";
import { noteHighlight, notePhrases } from "./note-code";
import { noteSlashMenuPlugin } from "./NoteSlashMenu";
import { noteSelectionToolbarPlugin } from "./NoteSelectionToolbar";
import "@mdxeditor/editor/style.css";

function WritingTools() {
  const editor = useCellValue(rootEditor$);
  const realm = useRealm();
  const [linkAt, setLinkAt] = useState<lexical.RangeSelection>();
  useEffect(() => editor?.registerCommand(chooseNoteLink, () => {
    const selection = lexical.$getSelection();
    if (lexical.$isRangeSelection(selection)) setLinkAt(selection.clone());
    return true;
  }, lexical.COMMAND_PRIORITY_NORMAL), [editor]);
  useEffect(() => {
    if (!editor) return;
    const shortcuts = registerMarkdownShortcuts(editor, [HIGHLIGHT, STRIKETHROUGH, referenceShortcut, {
      type: "text-match", trigger: "$", dependencies: [EquationNode], regExp: /(?<![\\$])\$([^$\n]+)\$$/,
      replace: (node, match) => {
        const equation = new EquationNode({ value: match[1], inline: true });
        node.replace(equation);
        equation.selectNext();
      },
    }]);
    const paste = editor.registerCommand(lexical.PASTE_COMMAND, (event) => {
      if (!("clipboardData" in event) || !event.clipboardData || event.clipboardData.files.length) return false;
      const markdown = event.clipboardData.getData("text/markdown");
      const text = markdown || event.clipboardData.getData("text/plain");
      const block = /^(?:#{1,6} |[-*+] |[0-9]+\. |> |```|~~~|\|.*\||\$\$|:::note)/m.test(text);
      const inline = /(?:\*\*[^*\n]+\*\*|~~[^~\n]+~~|\[[^\]\n]*\]\([^)\n]+\)|\[\[[^\]\n]+\]\])/.test(text);
      if (!(markdown || block || inline) || /^ {0,3}\[[^\]]+\]:/m.test(text)) return false;
      event.preventDefault();
      realm.pub(insertMarkdown$, text);
      return true;
    }, lexical.COMMAND_PRIORITY_HIGH);
    return () => { shortcuts(); paste(); };
  }, [editor, realm]);
  return editor ? <>
    <NoteBlockTools editor={editor} />
    {linkAt && <NoteSearch pickLink close={() => setLinkAt(undefined)} select={(_id, _path, name) => {
      editor.update(() => {
        lexical.$setSelection(linkAt.clone());
        lexical.$insertNodes([new ReferenceNode(name)]);
      });
    }} />}
  </> : null;
}

const writingTools = realmPlugin<EditorSubscription>({
  init(realm, subscribe) {
    realm.pub(addComposerChild$, WritingTools);
    if (subscribe) realm.pub(createRootEditorSubscription$, subscribe);
  },
});
const PLUGINS = [
  headingsPlugin(), listsPlugin(), quotePlugin(), linkPlugin(), linkDialogPlugin({ showLinkTitleField: false }), tablePlugin(), thematicBreakPlugin(),
  directivesPlugin({ directiveDescriptors: [AdmonitionDirectiveDescriptor] }),
  codeBlockPlugin({ defaultCodeBlockLanguage: "text" }),
  codeMirrorPlugin({ codeMirrorExtensions: [notePhrases, noteHighlight], codeBlockLanguages: {
    text: t("notes.plain"), ts: "TypeScript", tsx: "TSX", js: "JavaScript", jsx: "JSX", html: "HTML", css: "CSS",
    json: "JSON", python: "Python", bash: "Shell", sql: "SQL", java: "Java", c: "C", cpp: "C++", go: "Go", rust: "Rust",
    swift: "Swift", php: "PHP", yaml: "YAML", xml: "XML", md: "Markdown", mermaid: "Mermaid",
  } }),
  noteLinksPlugin(), noteMathPlugin(), noteAlignmentPlugin(), markdownShortcutPlugin(), noteSlashMenuPlugin(), noteSelectionToolbarPlugin(),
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
  "dialogControls.save": "common.save",
  "dialogControls.cancel": "common.cancel",
  "imageEditor.editImage": "notes.editImage",
  "imageEditor.deleteImage": "notes.deleteImage",
  "linkPreview.edit": "notes.editLink",
  "linkPreview.open": "notes.openLink",
  "linkPreview.remove": "notes.removeLink",
  "linkPreview.copyToClipboard": "notes.copyLink",
  "linkPreview.copied": "notes.copied",
  "codeblock.delete": "notes.deleteCode",
  "codeBlock.selectLanguage": "notes.language",
  "codeBlock.inlineLanguage": "notes.language",
  "table.alignCenter": "notes.table.center",
  "table.alignLeft": "notes.table.left",
  "table.alignRight": "notes.table.right",
  "table.columnMenu": "notes.table.column",
  "table.rowMenu": "notes.table.row",
  "table.deleteColumn": "notes.table.deleteColumn",
  "table.deleteRow": "notes.table.deleteRow",
  "table.deleteTable": "notes.table.delete",
  "table.insertColumnLeft": "notes.table.before",
  "table.insertColumnRight": "notes.table.after",
  "table.insertRowAbove": "notes.table.above",
  "table.insertRowBelow": "notes.table.below",
  "table.textAlignment": "notes.table.align",
};

export function NoteEditor({ draft }: { draft: NoteDraft }) {
  const [note] = useState(() => splitNote(draft.text));
  const title = useRef<HTMLTextAreaElement>(null);
  const body = useRef(note.body);
  const editor = useRef<lexical.LexicalEditor>(null);
  const plainBody = useRef<HTMLTextAreaElement>(null);
  const [plain, setPlain] = useState(() => /^ {0,3}\[[^\]]+\]:\s*/m.test(note.body));
  useLayoutEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  function editBody(text: string) {
    body.current = text;
    draft.edit(noteMarkdown(note, title.current?.value ?? note.title, text));
  }
  const [uploadFailed, setUploadFailed] = useState(false);
  const plugins = useMemo(() => [...PLUGINS, writingTools((root) => {
    editor.current = root;
    return () => { editor.current = null; };
  }), imagePlugin({
    ImageDialog: NoteImageDialog,
    disableImageResize: true,
    imagePreviewHandler: previewImage,
    imageUploadHandler: async (file) => {
      setUploadFailed(false);
      try { return await uploadNoteImage(file); }
      catch (error) { setUploadFailed(true); throw error; }
    },
  })], []);
  return <div className="notes-editor-width">
    <textarea ref={title} className="notes-title" rows={1} dir="auto" aria-label={t("notes.noteName")}
      placeholder={t("notes.titlePlaceholder")} defaultValue={note.title} maxLength={MAX_NOTE_TITLE_LENGTH}
      style={{ textAlign: note.alignment }} onBlur={draft.flush}
      onChange={(event) => {
        const field = event.currentTarget;
        if (field.value.includes("\n")) field.value = field.value.replace(/\n+/g, " ");
        draft.edit(noteMarkdown(note, field.value, body.current));
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        if (plainBody.current) {
          plainBody.current.focus();
          plainBody.current.setSelectionRange(0, 0);
        } else if (editor.current) {
          editor.current.getRootElement()?.focus({ preventScroll: true });
          editor.current.update(() => { lexical.$getRoot().selectStart(); }, { discrete: true });
        }
      }} />
    {uploadFailed && <div role="alert" className="text-sm text-danger">{t("notes.imageError")}
      <button type="button" className="ui-button" onClick={() => setUploadFailed(false)}>{t("common.close")}</button>
    </div>}
    {plain ? <>
      <p role="status" className="mb-2 text-[13px] text-ink-secondary">{t("notes.plainBody")}</p>
      <textarea ref={plainBody} className="notes-plain-body" aria-label={t("notes.editor")} dir="auto"
        defaultValue={body.current} onChange={(event) => editBody(event.currentTarget.value)} onBlur={draft.flush} />
    </> : <MDXEditor markdown={note.body} plugins={plugins} className="notes-editor" contentEditableClassName="notes-prose"
      placeholder={t("notes.placeholder")} suppressHtmlProcessing
      toMarkdownOptions={MARKDOWN_OPTIONS} lexicalTheme={NOTE_THEME}
      translation={(key, fallback, params) => {
        const label = EDITOR_LABELS[key];
        return label ? t(label) : fallback.replace(/{{(\w+)}}/g, (token, name: string) => String(params?.[name] ?? token));
      }}
      onChange={(markdown, initial) => { if (!initial) editBody(markdown); }}
      onError={() => queueMicrotask(() => setPlain(true))} onBlur={draft.flush} />}
  </div>;
}

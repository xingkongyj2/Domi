import {
  AdmonitionDirectiveDescriptor, MDXEditor, addComposerChild$, codeBlockPlugin, codeMirrorPlugin, directivesPlugin,
  headingsPlugin, imagePlugin, insertMarkdown$, lexical, lexicalTheme, linkDialogPlugin, linkPlugin, listsPlugin,
  markdownShortcutPlugin, quotePlugin, realmPlugin, rootEditor$, tablePlugin, thematicBreakPlugin, useCellValue, useRealm,
} from "@mdxeditor/editor";
import { HIGHLIGHT, STRIKETHROUGH, registerMarkdownShortcuts } from "@lexical/markdown";
import { $isHeadingNode } from "@lexical/rich-text";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { t } from "@/lib/i18n";
import type { LocaleKey } from "@/locales";
import type { NoteDraft } from "./note-draft";
import { previewImage, uploadNoteImage } from "./note-media";
import { NoteSearch } from "./NoteSearch";
import { chooseNoteLink, noteLinksPlugin, ReferenceNode, referenceShortcut } from "./NoteLinks";
import { noteAlignmentPlugin } from "./NoteAlignment";
import { NoteBlockTools } from "./NoteBlockTools";
import { EquationNode, noteMathPlugin } from "./NoteMath";
import { NoteImageDialog } from "./NoteImageDialog";
import { noteHighlight, notePhrases } from "./NoteSource";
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
  useLayoutEffect(() => editor?.registerRootListener((element) => {
    if (!element) return;
    queueMicrotask(() => {
      if (!element.isConnected || editor.getRootElement() !== element) return;
      element.focus({ preventScroll: true });
      editor.update(() => {
        const root = lexical.$getRoot();
        const title = root.getFirstChild();
        if ($isHeadingNode(title) && title.getTag() === "h1" && title.isEmpty() && !title.getNextSibling()) {
          root.append(lexical.$createParagraphNode());
        }
        root.selectStart();
      }, { discrete: true, tag: lexical.SKIP_SCROLL_INTO_VIEW_TAG });
    });
  }), [editor]);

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
    const enter = editor.registerCommand(lexical.KEY_ENTER_COMMAND, (event) => {
      if (!event || event.shiftKey || event.isComposing || editor.isComposing()) return false;
      const selection = lexical.$getSelection();
      if (!lexical.$isRangeSelection(selection) || !selection.isCollapsed()) return false;
      const first = lexical.$getRoot().getFirstChild();
      if (!$isHeadingNode(first) || first.getTag() !== "h1" || !first.getLastDescendant()?.is(selection.anchor.getNode())) return false;
      const next = first.getNextSibling();
      if (!lexical.$isParagraphNode(next) || !next.isEmpty() || selection.anchor.offset !== selection.anchor.getNode().getTextContentSize()) return false;
      event.preventDefault();
      next.selectStart();
      return true;
    }, lexical.COMMAND_PRIORITY_HIGH);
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
    return () => { shortcuts(); enter(); paste(); };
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

const writingTools = realmPlugin({ init: (realm) => realm.pub(addComposerChild$, WritingTools) });
const PLUGINS = [
  headingsPlugin(), listsPlugin(), quotePlugin(), linkPlugin(), linkDialogPlugin({ showLinkTitleField: false }), tablePlugin(), thematicBreakPlugin(),
  directivesPlugin({ directiveDescriptors: [AdmonitionDirectiveDescriptor] }),
  codeBlockPlugin({ defaultCodeBlockLanguage: "text" }),
  codeMirrorPlugin({ codeMirrorExtensions: [notePhrases, noteHighlight], codeBlockLanguages: {
    text: t("notes.plain"), ts: "TypeScript", tsx: "TSX", js: "JavaScript", jsx: "JSX", html: "HTML", css: "CSS",
    json: "JSON", python: "Python", bash: "Shell", sql: "SQL", java: "Java", c: "C", cpp: "C++", go: "Go", rust: "Rust",
    swift: "Swift", php: "PHP", yaml: "YAML", xml: "XML", md: "Markdown", mermaid: "Mermaid",
  } }),
  noteLinksPlugin(), noteMathPlugin(), noteAlignmentPlugin(), markdownShortcutPlugin(), noteSlashMenuPlugin(), noteSelectionToolbarPlugin(), writingTools(),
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

export function NoteEditor({ draft, fallback }: { draft: NoteDraft; fallback: () => void }) {
  const initialText = useRef(draft.text.trim() ? draft.text : "#");
  const [uploadFailed, setUploadFailed] = useState(false);
  const plugins = useMemo(() => [...PLUGINS, imagePlugin({
    ImageDialog: NoteImageDialog,
    disableImageResize: true,
    imagePreviewHandler: previewImage,
    imageUploadHandler: async (file) => {
      setUploadFailed(false);
      try { return await uploadNoteImage(file); }
      catch (error) { setUploadFailed(true); throw error; }
    },
  })], []);
  return <div className="notes-editor-width" style={{
    "--notes-title-placeholder": JSON.stringify(t("notes.titlePlaceholder")),
    "--notes-body-placeholder": JSON.stringify(t("notes.placeholder")),
  } as CSSProperties}>
    {uploadFailed && <div role="alert" className="text-sm text-danger">{t("notes.imageError")}
      <button type="button" className="ui-button" onClick={() => setUploadFailed(false)}>{t("common.close")}</button>
    </div>}
    <MDXEditor markdown={initialText.current} plugins={plugins} className="notes-editor" contentEditableClassName="notes-prose"
      placeholder={t("notes.placeholder")} suppressHtmlProcessing
      toMarkdownOptions={MARKDOWN_OPTIONS} lexicalTheme={NOTE_THEME}
      translation={(key, fallback, params) => {
        const label = EDITOR_LABELS[key];
        return label ? t(label) : fallback.replace(/{{(\w+)}}/g, (token, name: string) => String(params?.[name] ?? token));
      }}
      onChange={(markdown, initial) => {
        if (!initial) draft.edit(markdown.replace(/^#(?:\n{2,}|$)/, ""));
      }}
      onError={() => queueMicrotask(fallback)} onBlur={draft.flush} />
  </div>;
}

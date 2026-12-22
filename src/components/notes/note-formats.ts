import { $createHeadingNode, $createQuoteNode, type HeadingTagType } from "@lexical/rich-text";
import { $createCodeBlockNode, applyListType$, convertSelectionToNode$, insertDecoratorNode$, openNewImageDialog$, insertCodeBlock$, insertDirective$, insertTable$, insertThematicBreak$, lexical, openLinkEditDialog$, useRealm } from "@mdxeditor/editor";
import { AlignLeft, AlignCenter, AlignRight, FileSymlink, ImagePlus, Sigma, Radical, Underline, Pilcrow, Subscript, Superscript, Workflow, Bold, Braces, Code, Heading1, Heading2, Heading3, Heading4, Heading5, Heading6, Highlighter, Italic, Link2, List, ListChecks, ListOrdered, Minus, Quote, SquarePen, Strikethrough, Table2, type LucideIcon } from "lucide-react";
import type { Alignment } from "./note-alignment";
import { chooseNoteLink } from "./NoteLinks";
import { EquationNode } from "./NoteMath";
import type { LocaleKey } from "@/locales";

type FormatAction =
  | { type: "align"; value: Alignment }
  | { type: "heading"; value: HeadingTagType }
  | { type: "list"; value: "bullet" | "number" | "check" }
  | { type: "inline"; value: lexical.TextFormatType }
  | { type: "quote" | "divider" | "link" | "table" | "code-block" | "reference" | "callout" | "image" | "math" | "equation" | "mermaid" | "paragraph" };

export type NoteFormat = FormatAction & { id: string; label: LocaleKey; icon: LucideIcon };

export const INLINE_FORMATS = [
  { id: "bold", label: "notes.format.bold", icon: Bold, type: "inline", value: "bold" },
  { id: "italic", label: "notes.format.italic", icon: Italic, type: "inline", value: "italic" },
  { id: "strike", label: "notes.format.strike", icon: Strikethrough, type: "inline", value: "strikethrough" },
  { id: "underline", label: "notes.format.underline", icon: Underline, type: "inline", value: "underline" },
  { id: "highlight", label: "notes.format.highlight", icon: Highlighter, type: "inline", value: "highlight" },
  { id: "code", label: "notes.format.inlineCode", icon: Code, type: "inline", value: "code" },
] as const satisfies readonly NoteFormat[];

const LINK = { id: "link", label: "notes.format.link", icon: Link2, type: "link" } as const satisfies NoteFormat;

const MATH = { id: "math", label: "notes.format.math", icon: Radical, type: "math" } as const satisfies NoteFormat;
export const SELECTION_FORMATS = [...INLINE_FORMATS, LINK, MATH];

export const ALIGNMENTS = [
  { id: "align-left", label: "notes.table.left", icon: AlignLeft, type: "align", value: "left" },
  { id: "align-center", label: "notes.table.center", icon: AlignCenter, type: "align", value: "center" },
  { id: "align-right", label: "notes.table.right", icon: AlignRight, type: "align", value: "right" },
] as const satisfies readonly NoteFormat[];

export const BASIC_FORMATS: readonly NoteFormat[] = [
  { id: "h1", label: "notes.format.heading1", icon: Heading1, type: "heading", value: "h1" },
  { id: "h2", label: "notes.format.heading2", icon: Heading2, type: "heading", value: "h2" },
  { id: "h3", label: "notes.format.heading3", icon: Heading3, type: "heading", value: "h3" },
  { id: "h4", label: "notes.format.heading4", icon: Heading4, type: "heading", value: "h4" },
  { id: "h5", label: "notes.format.heading5", icon: Heading5, type: "heading", value: "h5" },
  { id: "h6", label: "notes.format.heading6", icon: Heading6, type: "heading", value: "h6" },
  { id: "bullet", label: "notes.format.bullet", icon: List, type: "list", value: "bullet" },
  { id: "number", label: "notes.format.number", icon: ListOrdered, type: "list", value: "number" },
  { id: "check", label: "notes.format.todo", icon: ListChecks, type: "list", value: "check" },
  { id: "quote", label: "notes.format.quote", icon: Quote, type: "quote" },
  { id: "divider", label: "notes.format.divider", icon: Minus, type: "divider" },
  { id: "paragraph", label: "notes.format.paragraph", icon: Pilcrow, type: "paragraph" },
  LINK, ...INLINE_FORMATS,
  { id: "sup", label: "notes.format.sup", icon: Superscript, type: "inline", value: "superscript" },
  { id: "sub", label: "notes.format.sub", icon: Subscript, type: "inline", value: "subscript" },
  MATH, ...ALIGNMENTS,
];

export const INSERT_FORMATS: readonly NoteFormat[] = [
  { id: "reference", label: "notes.reference", icon: FileSymlink, type: "reference" },
  { id: "image", label: "notes.format.image", icon: ImagePlus, type: "image" },
  { id: "table", label: "notes.format.table", icon: Table2, type: "table" },
  { id: "code-block", label: "notes.format.codeBlock", icon: Braces, type: "code-block" },
  { id: "equation", label: "notes.format.equation", icon: Sigma, type: "equation" },
  { id: "mermaid", label: "notes.format.mermaid", icon: Workflow, type: "mermaid" },
  { id: "callout", label: "notes.format.callout", icon: SquarePen, type: "callout" },
];

export function $replaceNoteParagraph(paragraph: lexical.ElementNode, format: NoteFormat): boolean {
  if (format.type !== "heading" && format.type !== "quote") return false;
  const replacement = format.type === "heading" ? $createHeadingNode(format.value) : $createQuoteNode();
  paragraph.replace(replacement);
  replacement.selectStart();
  return true;
}

export function useNoteFormat() {
  const realm = useRealm();
  return (editor: lexical.LexicalEditor, format: NoteFormat) => {
    switch (format.type) {
      case "align": editor.dispatchCommand(lexical.FORMAT_ELEMENT_COMMAND, format.value); break;
      case "heading": realm.pub(convertSelectionToNode$, () => $createHeadingNode(format.value)); break;
      case "paragraph": realm.pub(convertSelectionToNode$, () => lexical.$createParagraphNode()); break;
      case "quote": realm.pub(convertSelectionToNode$, () => $createQuoteNode()); break;
      case "reference": editor.dispatchCommand(chooseNoteLink, undefined); break;
      case "image": realm.pub(openNewImageDialog$); break;
      case "math":
      case "equation": {
        const value = editor.getEditorState().read(() => lexical.$getSelection()?.getTextContent() ?? "");
        realm.pub(insertDecoratorNode$, () => new EquationNode({ value, inline: format.type === "math" }));
        break;
      }
      case "mermaid": realm.pub(insertCodeBlock$, { language: "mermaid", code: "flowchart LR\n  A --> B" }); break;
      case "list": realm.pub(applyListType$, format.value); break;
      case "inline": editor.dispatchCommand(lexical.FORMAT_TEXT_COMMAND, format.value); break;
      case "divider": realm.pub(insertThematicBreak$); break;
      case "link": realm.pub(openLinkEditDialog$); break;
      case "table": realm.pub(insertTable$, { rows: 3, columns: 3 }); break;
      case "code-block": {
        const code = editor.getEditorState().read(() => lexical.$getSelection()?.getTextContent() ?? "");
        if (!code) realm.pub(insertCodeBlock$, { code: "" });
        else editor.update(() => {
          const selection = lexical.$getSelection();
          if (lexical.$isRangeSelection(selection)) selection.insertNodes([$createCodeBlockNode({ code, language: "text" })]);
        }, { tag: lexical.HISTORY_PUSH_TAG });
        break;
      }
      case "callout": realm.pub(insertDirective$, { type: "containerDirective", name: "note" }); break;
    }
  };
}

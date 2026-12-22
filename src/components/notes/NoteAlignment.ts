import { $createHeadingNode, $isHeadingNode } from "@lexical/rich-text";
import { addExportVisitor$, addImportVisitor$, addMdastExtension$, lexical, realmPlugin } from "@mdxeditor/editor";
import { alignedParagraphs } from "./note-alignment";

export const noteAlignmentPlugin = realmPlugin({
  init(realm) {
    realm.pub(addMdastExtension$, { transforms: [alignedParagraphs] });
    realm.pub(addImportVisitor$, {
      priority: 1,
      testNode: (node) => (node.type === "heading" || node.type === "paragraph") && !!node.data?.hProperties?.align,
      visitNode({ mdastNode, actions }) {
        if (mdastNode.type !== "heading" && mdastNode.type !== "paragraph") return;
        const align = mdastNode.data?.hProperties?.align;
        const block = mdastNode.type === "heading" ? $createHeadingNode(`h${mdastNode.depth}`) : lexical.$createParagraphNode();
        if (align === "center" || align === "right" || align === "left") block.setFormat(align);
        actions.addAndStepInto(block);
      },
    });
    realm.pub(addExportVisitor$, {
      priority: 1,
      testLexicalNode: (node): node is lexical.ElementNode =>
        (lexical.$isParagraphNode(node) || $isHeadingNode(node)) && lexical.$isRootNode(node.getParent()) &&
        !node.isEmpty() && ["left", "right", "center"].includes(node.getFormatType()),
      visitLexicalNode({ lexicalNode, mdastParent, actions }) {
        if (!lexical.$isElementNode(lexicalNode)) return;
        actions.appendToParent(mdastParent, { type: "html", value: `<div align="${lexicalNode.getFormatType()}">` });
        actions.nextVisitor();
        actions.appendToParent(mdastParent, { type: "html", value: "</div>" });
      },
    });
  },
});

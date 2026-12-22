import { addExportVisitor$, addImportVisitor$, addLexicalNode$, lexical, realmPlugin } from "@mdxeditor/editor";
import type { TextMatchTransformer } from "@lexical/markdown";
import { createContext, useContext } from "react";

const pattern = /\[\[([^[\]<>\n|]{1,160})\]\]/g;
export const chooseNoteLink = lexical.createCommand<void>();
export const NoteNavigation = createContext<(name: string) => void>(() => {});

export function referenceParts(text: string) {
  return text.split(pattern).map((value, index) => ({ value, link: index % 2 === 1 })).filter(({ value }) => value);
}

export function NoteLink({ name }: { name: string }) {
  const go = useContext(NoteNavigation);
  return <button type="button" className="notes-reference" onClick={() => go(name)}>{name}</button>;
}

export class ReferenceNode extends lexical.DecoratorNode<React.ReactElement> {
  __name: string;
  constructor(name = "", key?: lexical.NodeKey) {
    super(key);
    this.__name = name;
  }
  static getType() { return "note-link"; }
  static clone(node: ReferenceNode) { return new ReferenceNode(node.__name, node.__key); }
  static importJSON(data: lexical.SerializedLexicalNode & { name: string }) { return new ReferenceNode(data.name); }
  exportJSON() { return { ...super.exportJSON(), name: this.__name }; }
  createDOM() { return document.createElement("span"); }
  updateDOM() { return false; }
  isInline() { return true; }
  getTextContent() { return `[[${this.__name}]]`; }
  decorate() { return <NoteLink name={this.__name} />; }
}

export const referenceShortcut: TextMatchTransformer = {
  type: "text-match", dependencies: [ReferenceNode], trigger: "]", regExp: new RegExp(pattern.source + "$"),
  replace(node, match) {
    const link = new ReferenceNode(match[1]);
    node.replace(link);
    link.selectNext();
  },
};

export const noteLinksPlugin = realmPlugin({
  init(realm) {
    realm.pub(addLexicalNode$, ReferenceNode);
    realm.pub(addImportVisitor$, {
      priority: 1,
      testNode: (node) => node.type === "text" && node.value.includes("[["),
      visitNode({ actions, mdastNode: node }) {
        if (node.type !== "text") return;
        for (const part of referenceParts(node.value)) {
          actions.addAndStepInto(part.link ? new ReferenceNode(part.value) :
            lexical.$createTextNode(part.value).setFormat(actions.getParentFormatting()));
        }
      },
    });
    realm.pub(addExportVisitor$, {
      testLexicalNode: (node): node is ReferenceNode => node instanceof ReferenceNode,
      visitLexicalNode({ lexicalNode, mdastParent, actions }) {
        actions.appendToParent(mdastParent, { type: "html", value: lexicalNode.getTextContent() });
      },
    });
  },
});

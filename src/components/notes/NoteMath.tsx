import {
  addExportVisitor$, addImportVisitor$, addLexicalNode$, addMdastExtension$, addSyntaxExtension$,
  addToMarkdownExtension$, lexical, realmPlugin,
} from "@mdxeditor/editor";
import { mathFromMarkdown, mathToMarkdown } from "mdast-util-math";
import { math } from "micromark-extension-math";
import katex from "katex";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { t } from "@/lib/i18n";
import "katex/dist/katex.min.css";

type Formula = { value: string; inline: boolean; meta?: string | null };

function Equation({ value, inline }: Formula) {
  const output = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (output.current) katex.render(value, output.current, { throwOnError: false, displayMode: !inline, maxSize: 20, trust: false });
  }, [value, inline]);
  return <span ref={output} />;
}

function MathDialog({ formula, done }: { formula: Formula; done: (value?: string) => void }) {
  const modal = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(formula.value);
  const label = t(formula.inline ? "notes.format.math" : "notes.format.equation");
  useModalDialog(modal, () => done());
  return createPortal(
    <div className="ui-scrim fixed inset-0 z-[85] flex items-center justify-center p-4"
      onMouseDown={(event) => { if (event.target === event.currentTarget) done(); }}>
      <div role="dialog" tabIndex={-1} aria-modal="true" aria-label={label} ref={modal} className="ui-modal w-full max-w-lg space-y-4 p-5">
        <h2 className="text-[17px] font-semibold">{label}</h2>
        <textarea dir="ltr" aria-label={label} autoFocus value={value} rows={formula.inline ? 1 : 4} placeholder="E = mc^2"
          className="w-full rounded-lg border border-hairline bg-inset p-2 font-mono text-sm"
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.key !== "Enter" || !(formula.inline || event.metaKey || event.ctrlKey)) return;
            event.preventDefault();
            if (value.trim()) done(value.trim());
          }} />
        <div className="overflow-auto text-center"><Equation value={value} inline={formula.inline} /></div>
        <div className="flex justify-end gap-2">
          {formula.value && <button type="button" className="ui-button me-auto text-danger" onClick={() => done("")}>{t("common.delete")}</button>}
          <button type="button" className="ui-button" onClick={() => done()}>{t("common.cancel")}</button>
          <button type="button" disabled={!value.trim()} className="ui-button ui-button-primary" onClick={() => done(value.trim())}>{t("common.save")}</button>
        </div>
      </div>
    </div>, document.body);
}

function EditableEquation({ editor, nodeKey, formula }: { editor: lexical.LexicalEditor; nodeKey: string; formula: Formula }) {
  const [open, setOpen] = useState(!formula.value);
  function finish(value?: string) {
    setOpen(false);
    editor.update(() => {
      const node = lexical.$getNodeByKey(nodeKey);
      if (!(node instanceof EquationNode)) return;
      if (value === "" || (value === undefined && !formula.value)) node.remove();
      else if (value) node.getWritable().__formula = { ...formula, value };
    });
  }
  return <>
    <button type="button" className="notes-equation" title={t(formula.inline ? "notes.format.math" : "notes.format.equation")}
      onClick={() => setOpen(true)}><Equation {...formula} /></button>
    {open && <MathDialog formula={formula} done={finish} />}
  </>;
}

export class EquationNode extends lexical.DecoratorNode<React.ReactElement> {
  __formula: Formula;
  constructor(formula: Formula = { inline: true, value: "" }, key?: lexical.NodeKey) {
    super(key);
    this.__formula = formula;
  }
  static getType() { return "note-equation"; }
  static clone(node: EquationNode) { return new EquationNode(node.__formula, node.__key); }
  static importJSON(data: lexical.SerializedLexicalNode & Formula) { return new EquationNode(data); }
  exportJSON() { return { ...super.exportJSON(), ...this.__formula }; }
  isInline() { return this.__formula.inline; }
  createDOM() { return document.createElement(this.isInline() ? "span" : "div"); }
  updateDOM() { return false; }
  getTextContent() { return this.__formula.value; }
  decorate(editor: lexical.LexicalEditor) {
    return <EditableEquation editor={editor} nodeKey={this.__key} formula={this.__formula} />;
  }
}

export const noteMathPlugin = realmPlugin({
  init(realm) {
    realm.pub(addLexicalNode$, EquationNode);
    realm.pub(addSyntaxExtension$, math());
    realm.pub(addMdastExtension$, mathFromMarkdown());
    realm.pub(addToMarkdownExtension$, mathToMarkdown());
    realm.pub(addImportVisitor$, {
      testNode: (node) => node.type === "math" || node.type === "inlineMath",
      visitNode({ actions, mdastNode: node }) {
        if (node.type === "math" || node.type === "inlineMath") {
          actions.addAndStepInto(new EquationNode({ value: node.value, inline: node.type === "inlineMath", meta: node.type === "math" ? node.meta : null }));
        }
      },
    });
    realm.pub(addExportVisitor$, {
      testLexicalNode: (node): node is EquationNode => node instanceof EquationNode,
      visitLexicalNode({ lexicalNode, mdastParent, actions }) {
        if (!(lexicalNode instanceof EquationNode)) return;
        const { value, inline, meta } = lexicalNode.__formula;
        actions.appendToParent(mdastParent, inline ? { type: "inlineMath", value } : { type: "math", value, meta });
      },
    });
  },
});

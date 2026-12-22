import { memo, type ComponentProps } from "react";
import Markdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { directive } from "micromark-extension-directive";
import { directiveFromMarkdown } from "mdast-util-directive";
import { highlightMark } from "micromark-extension-highlight-mark";
import { highlightMarkFromMarkdown } from "mdast-util-highlight-mark";
import { CodeBlock } from "../CodeBlock";
import { noteFrontmatter } from "../../../shared/notes";
import { MermaidDiagram } from "../ChatMarkdown";
import { NoteLink, referenceParts } from "./NoteLinks";
import { NoteImage } from "./NoteGallery";
import { alignedParagraphs } from "./note-alignment";
import { noteImageUrl } from "./note-media";

type MarkdownNode = {
  type: string;
  name?: string;
  children?: MarkdownNode[];
  value?: string;
  data?: Record<string, unknown>;
};

function decorate(node: MarkdownNode) {
  if (node.type === "highlight") node.data = { hName: "mark" };
  if (node.type === "containerDirective") node.data = { hName: "aside", hProperties: { className: ["notes-callout"] } };
  const list = node.children;
  if (!list) return;
  for (let i = 0; i < list.length; i++) {
    const child = list[i];
    if (node.type !== "link" && child.type === "text" && child.value?.includes("[[")) {
      const parts = referenceParts(child.value).map(({ value, link }) => link
        ? { type: "link", url: "#", data: { hProperties: { noteReference: value } }, children: [{ type: "text", value }] }
        : { type: "text", value });
      list.splice(i, 1, ...parts);
      i += parts.length - 1;
      continue;
    }
    if (child.type === "html") {
      const tag = /^<(u|sub|sup)>$/.exec(child.value ?? "")?.[1];
      if (tag) {
        const end = list.findIndex((item, j) => j > i && item.type === "html" && item.value === `</${tag}>`);
        if (end > i) {
          child.type = "emphasis";
          child.data = { hName: tag };
          child.children = list.splice(i + 1, end - i).slice(0, -1);
        }
      } else if (/^<br\s*\/?>$/.test(child.value ?? "")) child.type = "break";
    }
    decorate(child);
  }
}

function noteSyntax(this: { data(): object }) {
  const data = this.data() as { micromarkExtensions?: unknown[]; fromMarkdownExtensions?: unknown[] };
  (data.micromarkExtensions ??= []).push(directive(), highlightMark());
  (data.fromMarkdownExtensions ??= []).push(directiveFromMarkdown(), highlightMarkFromMarkdown, { transforms: [alignedParagraphs] });
  return decorate;
}

const options: ComponentProps<typeof Markdown> = {
  remarkPlugins: [[remarkGfm, { singleTilde: false }], remarkMath, noteSyntax],
  rehypePlugins: [[rehypeKatex, { trust: false, maxSize: 20 }]],
  urlTransform: (url, key) => key === "src" ? noteImageUrl(url) : defaultUrlTransform(url),
  skipHtml: true,
  components: {
    img: ({ src, alt }) => <NoteImage src={String(src ?? "")} alt={alt ?? ""} />,
    a: ({ href, children, id, node }) => {
      const reference = node?.properties.noteReference;
      if (typeof reference === "string") return <NoteLink name={reference} />;
      if (!href?.startsWith("#")) return <a href={href} target="_blank" rel="noreferrer">{children}</a>;
      return <a href={href} id={id} onClick={(event) => {
        event.preventDefault();
        const article = event.currentTarget.closest("article");
        if (!article) return;
        let anchor: string;
        try { anchor = decodeURIComponent(href.slice(1)); } catch { return; }
        const target = article.querySelector("#" + CSS.escape(anchor || "top")) ??
          Array.from(article.querySelectorAll("h1,h2,h3,h4,h5,h6")).find((heading) =>
            heading.textContent.trim().toLowerCase().replace(/\s+/g, "-") === anchor.toLowerCase());
        (anchor ? target : article)?.scrollIntoView({ block: "start" });
      }}>{children}</a>;
    },
    table: ({ children }) => <div className="overflow-x-auto"><table>{children}</table></div>,
    pre: ({ node, children }) => {
      const code = node?.children[0];
      if (code?.type !== "element" || code.tagName !== "code") return <pre>{children}</pre>;
      const lang = /language-([\w+#.-]+)/.exec(String(code.properties.className))?.[1] ?? "";
      const value = code.children.map((part) => part.type === "text" ? part.value : "").join("").replace(/\n$/, "");
      return lang === "mermaid" ? <MermaidDiagram code={value} /> : <CodeBlock lang={lang} code={value} />;
    },
  },
};

export const NotePreview = memo(function NotePreview({ text }: { text: string }) {
  return <article className="notes-prose notes-editor-width notes-preview" dir="auto">
    <Markdown {...options}>{text.slice(noteFrontmatter(text).length)}</Markdown>
  </article>;
});

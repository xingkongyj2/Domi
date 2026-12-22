import { fromMarkdown } from "mdast-util-from-markdown";
import { expect, it } from "vitest";
import { alignedParagraphs } from "./note-alignment";

function parse(markdown: string) {
  return fromMarkdown(markdown, { mdastExtensions: [{ transforms: [alignedParagraphs] }] }).children;
}

it("preserves inline formatting and heading depth across adjacent aligned blocks", () => {
  const markdown = '<div align="center">\n\n## **标题**\n\n</div>\n\n<div align="right">\n\n正文\n\n</div>';
  expect(parse(markdown)).toMatchObject([
    { type: "heading", depth: 2, data: { hProperties: { align: "center" } }, children: [{ type: "strong" }] },
    { type: "paragraph", data: { hProperties: { align: "right" } }, children: [{ value: "正文" }] },
  ]);
});

it.each([
  '<div align="left" class="custom">\n\n正文\n\n</div>',
  '<div align="right">\n\n一\n\n二\n\n</div>',
  '<div align="center">\n\n正文\n\n</section>',
  '~~~html\n<div align="center">\n\n正文\n\n</div>\n~~~',
])("leaves unrelated Markdown and HTML intact (%s)", (markdown) => {
  expect(parse(markdown)).toEqual(fromMarkdown(markdown).children);
});

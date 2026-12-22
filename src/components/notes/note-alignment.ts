import type { fromMarkdown } from "mdast-util-from-markdown";

type Tree = ReturnType<typeof fromMarkdown>;
export type Alignment = "left" | "center" | "right";

export function alignedParagraphs(tree: Tree) {
  const children = tree.children;
  for (let i = 0; i + 2 < children.length; i++) {
    const start = children[i];
    const block = children[i + 1];
    const end = children[i + 2];
    if (start.type !== "html" || end.type !== "html" || end.value !== "</div>" ||
      (block.type !== "heading" && block.type !== "paragraph")) continue;
    const align = /^<div align="(left|right|center)">$/.exec(start.value)?.[1];
    if (!align) continue;
    block.data = { ...block.data, hProperties: { ...block.data?.hProperties, align } };
    children.splice(i, 3, block);
  }
}
